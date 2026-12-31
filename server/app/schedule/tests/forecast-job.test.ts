/* The calendar of a sequence's Rules tab against the job: on the same store, with a clock that moves over two weeks, the job sends
   the same people the same steps on the same days as the forecast said on the first day. Invented data only.
   Run: node --test server/app/schedule/tests/forecast-job.test.ts */
import { test } from "node:test";
import assert from "node:assert/strict";
import { forecast } from "../../../../src/contracts/forecast.ts";
import { windowOf } from "../../../../src/contracts/sending.ts";
import { heldOf } from "../held.ts";
import { LIMITS, runSequences } from "../sequences.ts";
import { memoryDb } from "./_memory-db.ts";

const TEAM = { start: "09:00", end: "17:00", time_zone: "Europe/Brussels" };
/* Monday 7 December 2026, 08:00 in Brussels */
const START = new Date("2026-12-07T07:00:00Z");
const person = (n: number) => ({ id: `p${n}`, firstName: `P${n}`, email: `p${n}@example.test` });
const day = (k: number) => new Date(Date.UTC(2026, 11, 7 + k)).toISOString().slice(0, 10);
const reached = (on: string, to: string) => ({ steps: { 0: { ch: "out", on, dry: false, to } } });

test("over two weeks the job sends what the calendar showed, and holds who the line above it names", async () => {
  const schedule = { perDay: 3, newPerDay: 2, skipDays: 30, daysOff: ["2026-12-10"] },
    steps = [
      { ch: "out", d: 0, b: "Hello {first}" },
      { ch: "out", d: 3, b: "Again, {first}" }
    ],
    people = [1, 2, 3, 4, 5, 6, 7].map(person);
  const db = memoryDb({
    "@members": { "user-1": { id: "member-1", name: "Ines Vandaal", accounts: [] } },
    "x.sequences": {
      v: 1,
      d: {
        list: [{ id: "s1", name: "Planners", need: null, owner: "user-1", state: "active", schedule, steps }],
        enrolled: { s1: people.map(p => p.id) },
        runs: {
          s1: {},
          /* p2 was written to by another sequence 25 days ago: free on the 12th, a Saturday; p3 ten days ago: free only after them */
          s2: {
            p2: reached("2026-11-12T10:00:00Z", "p2@example.test"),
            p3: reached("2026-11-27T10:00:00Z", "p3@example.test")
          }
        },
        tests: []
      }
    },
    data: { v: 1, d: { people } },
    "x.team": { v: 1, d: { rules: { wait: 7 } } }
  });
  const messaging = {
    live: async () => ({ live: false }),
    channels: async () => [{ id: "email", label: "email" }],
    send: async () => ({ id: "m", state: "dry-run" as const })
  };
  const { holds } = await heldOf({
    db,
    messaging,
    refused: false,
    now: START,
    hours: TEAM,
    by: "user-1",
    seq: "s1",
    schedule,
    ask: false
  });
  assert.deepEqual(
    holds.filter(h => h.step === 0).map(h => [h.person, h.from]),
    [
      ["p2", "2026-12-14"],
      ["p3", "2026-12-28"]
    ]
  );
  const ahead = forecast({
    steps,
    waiting: people.map(p => ({ id: p.id, step: 0, due: day(0) })),
    window: windowOf({ schedule }, TEAM),
    now: START,
    perDay: 3,
    newPerDay: 2,
    today: { sent: 0, started: 0 },
    team: { limits: { ...LIMITS }, used: {} },
    holds
  });
  const said = Object.entries(ahead.days)
    .filter(([d]) => d < day(14))
    .map(([d, x]) => [d, [...x.first, ...x.follow].map(p => `${p.id}.${p.step}`).sort()]);

  for (let k = 0; k < 14; k++)
    for (const hour of ["09:05", "11:00", "13:00", "16:30"])
      await runSequences({ db, messaging, now: new Date(`${day(k)}T${hour}:00Z`), hours: TEAM });
  const went = new Map<string, string[]>();
  for (const [id, run] of Object.entries(db.doc("x.sequences").d.runs.s1))
    for (const [i, x] of Object.entries("steps" in run ? (run.steps ?? {}) : {})) {
      const d = x.on.slice(0, 10);
      went.set(d, [...(went.get(d) ?? []), `${id}.${i}`].sort());
    }
  assert.deepEqual([...went].sort(), said);
  assert.ok(said.length >= 4, "the weeks hold several days of sends");
});

test("a follow-up is never held by the first message of its own sequence", async () => {
  const first = "2026-12-01T10:00:00Z",
    schedule = { skipDays: 90 },
    people = [person(1)];
  const db = memoryDb({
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
            schedule,
            steps: [
              { ch: "out", d: 0, b: "Hello {first}" },
              { ch: "out", d: 3, b: "Again, {first}" }
            ]
          }
        ],
        enrolled: { s1: ["p1"] },
        /* really sent, so the job asks whether they replied before the follow-up */
        runs: {
          s1: {
            p1: {
              steps: {
                0: { ch: "out", on: first, dry: false, to: "p1@example.test", account: "acc", channel: "email" }
              }
            }
          }
        },
        tests: []
      }
    },
    data: { v: 1, d: { people } },
    "x.team": { v: 1, d: { rules: { wait: 30 } } }
  });
  const sends: string[] = [];
  const messaging = {
    repliedSince: async () => ({ replied: false }),
    live: async () => ({ live: false }),
    channels: async () => [{ id: "email", label: "email" }],
    send: async (x: { text: string }) => {
      sends.push(x.text);
      return { id: "m", state: "dry-run" as const };
    }
  };
  const asked = {
    db,
    messaging,
    refused: false,
    now: START,
    hours: TEAM,
    by: "user-1",
    seq: "s1",
    schedule,
    ask: false
  };
  assert.deepEqual((await heldOf(asked)).holds, []);
  await runSequences({ db, messaging, now: new Date("2026-12-07T10:00:00Z"), hours: TEAM });
  assert.deepEqual(sends, ["Again, P1"]);
});
