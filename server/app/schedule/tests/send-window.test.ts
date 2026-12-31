/* A sequence's own sending schedule (src/contracts/sending.ts) on a fixed clock: the window, the next moment a message may leave,
   and the sequences job held to it. Invented data only.
   Run: node --test server/app/schedule/tests/send-window.test.ts */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  evenHours,
  hoursAWeek,
  mayLeave,
  nextMoment,
  sendingScheduleSchema,
  skipDaysOf,
  weekText,
  windowOf
} from "../../../../src/contracts/sending.ts";
import { runSequences } from "../sequences.ts";
import { runCampaigns } from "../sequence-campaigns.ts";
import { checkDocument } from "../../routes/v3/_state-docs.ts";
import { service } from "./_campaign-service.ts";
import { campaignWorld, NOW } from "./_campaign-world.ts";
import { memoryDb } from "./_memory-db.ts";

const TEAM = { start: "09:00", end: "17:00", time_zone: "Europe/Brussels" };
/* each number is an hour of the day, as a stretch of one hour */
const week = (days: { [d: number]: number[] }) =>
  Array.from({ length: 7 }, (_, d) => (days[d] ?? []).map(h => [h * 60, h * 60 + 60] as const));
const own = (schedule: object) => windowOf({ schedule }, TEAM);
const at = (t: string) => new Date(t);
const next = (from: string, schedule: object) => nextMoment(at(from), own(schedule))?.toISOString() ?? null;

test("with no schedule of its own a sequence keeps the team's hours, the end minute included, and weekdays by its rule", () => {
  const w = windowOf({}, TEAM);
  assert.deepEqual(
    ["07:59", "08:00", "16:00", "16:01"].map(t => mayLeave(at(`2026-12-09T${t}:00Z`), w)),
    [false, true, true, false]
  );
  assert.equal(mayLeave(at("2026-12-12T10:00:00Z"), w), false, "Saturday");
  assert.equal(mayLeave(at("2026-12-12T10:00:00Z"), windowOf({ rules: [true, false] }, TEAM)), true);
  assert.equal(weekText(w), "Mon to Fri, 09:00 to 17:00");
  assert.equal(skipDaysOf({}), 90);
  assert.equal(skipDaysOf({ rules: [true, true, false] }), null);
  assert.equal(skipDaysOf({ schedule: { skipDays: 30 } }), 30);
});

test("an hour at midnight: the last hour of a day and the first of the next", () => {
  const schedule = { week: week({ 2: [23], 3: [0] }), timeZone: "UTC" };
  assert.equal(mayLeave(at("2026-12-09T23:59:00Z"), own(schedule)), true);
  assert.equal(mayLeave(at("2026-12-10T00:30:00Z"), own(schedule)), true);
  assert.equal(mayLeave(at("2026-12-10T01:00:00Z"), own(schedule)), false);
  assert.equal(next("2026-12-10T01:00:00Z", schedule), "2026-12-16T23:00:00.000Z");
});

test("summer time: 09:00 stays 09:00 on the zone's clock, and an hour the clock skips is not sent in", () => {
  const nine = { week: week({ 0: [9] }), timeZone: "America/New_York" };
  assert.equal(next("2026-03-02T16:00:00Z", nine), "2026-03-09T13:00:00.000Z", "13:00 UTC once summer time is on");
  /* Brussels skips 02:00 to 03:00 on Sunday 29 March 2026 */
  const two = { week: week({ 6: [2] }) };
  assert.equal(next("2026-03-28T12:00:00Z", two), "2026-04-05T00:00:00.000Z");
});

test("a week with no hours never sends; a day off is skipped", () => {
  const none = own({ week: week({}) });
  assert.equal(mayLeave(at("2026-12-09T10:00:00Z"), none), false);
  assert.equal(nextMoment(at("2026-12-09T10:00:00Z"), none), null);
  assert.equal(weekText(none), "No sending hours");
  const off = { week: week({ 2: [10], 3: [10] }), daysOff: ["2026-12-09"] };
  assert.equal(mayLeave(at("2026-12-09T09:30:00Z"), own(off)), false);
  assert.equal(next("2026-12-09T09:30:00Z", off), "2026-12-10T09:00:00.000Z");
  assert.equal(mayLeave(at("2026-12-09T09:30:00Z"), windowOf({ schedule: { daysOff: ["2026-12-09"] } }, TEAM)), false);
});

test("the hours a week, and whether one start and one end can say them", () => {
  const w = own({ week: week({ 0: [9, 10, 11], 1: [9, 10, 11] }) });
  assert.equal(hoursAWeek(w), 6);
  assert.deepEqual(evenHours(w), { days: [0, 1], start: "09:00", end: "12:00" });
  assert.equal(evenHours(own({ week: week({ 0: [9, 14] }) })), null);
  assert.equal(hoursAWeek(windowOf({}, TEAM)), 40);
});

test("a schedule that is not one is refused on save, and sends nothing if it is met", async () => {
  const bad = (day: number[][]) => sendingScheduleSchema.safeParse({ week: [day, [], [], [], [], [], []] }).success;
  assert.equal(bad([[540, 1020]]), true);
  assert.equal(bad([[1020, 540]]), false);
  assert.equal(bad([[545, 600]]), false, "to the quarter hour");
  assert.equal(sendingScheduleSchema.safeParse({ timeZone: "Mars/One" }).success, false);
  assert.equal(mayLeave(at("2026-12-09T10:00:00Z"), own({ week: "all" })), false);
  const refused: string[] = [];
  await checkDocument(memoryDb({}), {
    pre: "",
    row: "x.sequences",
    key: "x.sequences",
    value: { v: 1, d: { list: [{ id: "s1", schedule: { perDay: -1 } }] } },
    refuse: why => {
      refused.push(why);
      throw new Error(why);
    }
  }).catch(() => undefined);
  assert.equal(refused.length, 1);
});

/* ---- the job ---- */
const person = (n: number) => ({ id: `p${n}`, firstName: `P${n}`, email: `p${n}@example.test` });
const world = (
  seq: object,
  people = [person(1), person(2), person(3)],
  others: object[] = [],
  runs: object = {},
  wait?: number
) =>
  memoryDb({
    "@members": { "user-1": { id: "member-1", name: "Ines Vandaal", accounts: [] } },
    "x.sequences": {
      v: 1,
      d: {
        list: [
          {
            id: "s1",
            name: "Planners",
            need: null,
            owner: "user-1",
            state: "active",
            steps: [{ ch: "out", d: 0, b: "Hello {first}" }],
            ...seq
          },
          ...others
        ],
        enrolled: { s1: people.map(p => p.id) },
        runs,
        tests: []
      }
    },
    data: { v: 1, d: { people } },
    /* the team's own wait between two contacts (Team screen), which holds beside the sequence's */
    ...(wait === undefined ? {} : { "x.team": { v: 1, d: { rules: { wait } } } })
  });
const job = async (db: ReturnType<typeof memoryDb>, now: string) => {
  const sends: string[] = [];
  const messaging = {
    live: async () => ({ live: false }),
    channels: async () => [{ id: "email", label: "email" }],
    send: async (x: { to: string }) => {
      sends.push(x.to);
      return { id: "m", state: "dry-run" as const };
    }
  };
  const out = await runSequences({ db, messaging, now: at(now), hours: TEAM });
  return { sends, note: out.note };
};
/* Wednesday 9 December 2026, 19:30 in Brussels: after the team's hours */
const EVENING = "2026-12-09T18:30:00Z";

test("the job sends in the hours painted for the sequence, after the team's hours too, and not outside them", async () => {
  assert.equal((await job(world({}), EVENING)).sends.length, 0, "the team's hours");
  assert.equal((await job(world({ schedule: { week: week({ 2: [19] }) } }), EVENING)).sends.length, 3);
  assert.equal((await job(world({ schedule: { week: week({ 2: [20] }) } }), EVENING)).sends.length, 0);
  assert.equal((await job(world({ schedule: { week: week({ 2: [10] }) } }), "2026-12-09T13:00:00Z")).sends.length, 0);
});

test("the job sends nothing on a day off", async () => {
  assert.equal((await job(world({ schedule: { daysOff: ["2026-12-09"] } }), "2026-12-09T10:00:00Z")).sends.length, 0);
});

test("messages a day and new people a day stop the job, dry runs counted", async () => {
  for (const schedule of [{ perDay: 2 }, { newPerDay: 2 }]) {
    const db = world({ schedule });
    assert.equal((await job(db, "2026-12-09T10:00:00Z")).sends.length, 2, JSON.stringify(schedule));
    assert.equal((await job(db, "2026-12-09T10:15:00Z")).sends.length, 0, "the same day");
    assert.match(db.doc("x.sequences").d.runs.s1.p3.held ?? "", /a day/);
  }
});

test("a contact by another sequence keeps a person out for the number of days of this one", async () => {
  const before = {
      s2: { p1: { steps: { 0: { ch: "out", on: "2026-11-09T10:00:00Z", dry: false, to: "p1@example.test" } } } }
    },
    two = [person(1)];
  const sends = async (schedule: object) =>
    (await job(world({ schedule }, two, [], structuredClone(before), 7), "2026-12-09T10:00:00Z")).sends.length;
  assert.equal(await sends({ skipDays: 60 }), 0);
  assert.equal(await sends({ skipDays: 14 }), 1);
  assert.equal(await sends({ skipDays: null }), 1);
});

test("a campaign gets a painted week that one start and one end can say, else the team's hours; a day off pauses it", async () => {
  const told: object[] = [];
  const db = campaignWorld({ rules: [true, true, true, false] }),
    S = service(),
    messaging = {
      ...S,
      setCampaignSchedule: async (x: { campaignId: string; schedule: object }) => {
        told.push(x.schedule);
        return { id: x.campaignId, status: "active" };
      }
    };
  const run = () => runCampaigns({ db, messaging, now: NOW, hours: TEAM });
  await run();
  const s = () => db.doc("x.sequences").d.list[0];
  s().schedule = { week: week({ 0: [8, 9], 2: [8, 9] }) };
  await run();
  assert.deepEqual(told.at(-1), { timezone: "Europe/Brussels", days: ["mon", "wed"], start: "08:00", end: "10:00" });
  s().schedule = { week: week({ 0: [8], 2: [8, 14] }) };
  await run();
  assert.deepEqual(told.at(-1), {
    timezone: "Europe/Brussels",
    days: ["mon", "tue", "wed", "thu", "fri"],
    start: "09:00",
    end: "17:00"
  });
  s().schedule = { daysOff: [NOW.toISOString().slice(0, 10)] };
  await run();
  const rec = db.doc("x.sequences").d.runs.s1["@campaign"];
  assert.equal(rec && "status" in rec ? rec.status : "", "paused");
});
