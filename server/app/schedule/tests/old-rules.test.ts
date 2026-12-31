/* The two switches of before, "Weekdays only" (rules[1]) and "Skip people contacted in 90 days" (rules[2]), in their four
   settings: the Rules tab's week, the calendar's forecast and the job agree, before and after a save that changes nothing. Invented
   data only. Run: node --test server/app/schedule/tests/old-rules.test.ts */
import { test } from "node:test";
import assert from "node:assert/strict";
import { forecast } from "../../../../src/contracts/forecast.ts";
import {
  draftOf,
  rulesOf,
  scheduleFrom,
  spansOf,
  weekdaysOnly,
  windowFor
} from "../../../../public/app/ui/sequences/schedule/model.ts";
import { heldOf } from "../held.ts";
import { LIMITS, runSequences } from "../sequences.ts";
import { memoryDb } from "./_memory-db.ts";

const TEAM = { start: "09:00", end: "17:00", time_zone: "Europe/Brussels" };
/* Saturday 12 December 2026 and Monday 14 December, 10:00 in Brussels */
const SATURDAY = new Date("2026-12-12T09:00:00Z"),
  MONDAY = new Date("2026-12-14T09:00:00Z");
const people = [1, 2].map(n => ({ id: `p${n}`, firstName: `P${n}`, email: `p${n}@example.test` }));
const steps = [{ ch: "out", d: 0, b: "Hello {first}" }];

const world = (rules: boolean[]) =>
  memoryDb({
    "@members": { "user-1": { id: "member-1", name: "Ines Vandaal", accounts: [] } },
    "x.sequences": {
      v: 1,
      d: {
        list: [{ id: "s1", name: "Planners", need: null, owner: "user-1", state: "active", rules, steps }],
        enrolled: { s1: people.map(p => p.id) },
        /* p2 was written to by another sequence 20 days before */
        runs: {
          s1: {},
          s2: { p2: { steps: { 0: { ch: "out", on: "2026-11-22T10:00:00Z", dry: false, to: "p2@example.test" } } } }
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

/* who the page shows leaving today, and who the job then sends to */
async function both(rules: boolean[], schedule: ReturnType<typeof scheduleFrom>, now: Date) {
  const db = world(rules),
    s = { rules, schedule },
    draft = draftOf(s, TEAM),
    { holds } = await heldOf({
      db,
      messaging,
      refused: false,
      now,
      hours: TEAM,
      by: "user-1",
      seq: "s1",
      schedule,
      ask: draft.ask
    }),
    ahead = forecast({
      steps,
      waiting: people.map(p => ({ id: p.id, step: 0, due: "2026-12-01" })),
      window: windowFor(draft, s, TEAM),
      now,
      perDay: draft.perDay,
      newPerDay: draft.newPerDay,
      today: { sent: 0, started: 0 },
      team: { limits: { ...LIMITS }, used: {} },
      holds
    });
  await runSequences({ db, messaging, now, hours: TEAM });
  const day = now.toISOString().slice(0, 10);
  const sent = Object.entries(db.doc("x.sequences").d.runs.s1)
    .filter(([, run]) => "steps" in run && run.steps?.[0])
    .map(([id]) => id);
  return { shown: (ahead.days[day]?.first ?? []).map(p => p.id).sort(), sent: sent.sort() };
}

for (const weekdays of [true, false])
  for (const skip of [true, false])
    test(`weekdays only ${weekdays}, skip contacted ${skip}: page, forecast and job agree before and after a save`, async () => {
      const rules = [true, weekdays, skip, false],
        s = { rules },
        draft = draftOf(s, TEAM);
      /* the page: the week and the number of days as the job treats them */
      assert.deepEqual(
        spansOf(windowFor(draft, s, TEAM)).map(d => d.length > 0),
        [true, true, true, true, true, !weekdays, !weekdays]
      );
      assert.equal(draft.skipDays, skip ? 90 : null);
      /* a save without a change writes the same rules and no schedule */
      assert.deepEqual(rulesOf(draft, s), rules);
      assert.equal(scheduleFrom(draft, s, TEAM), undefined);
      const who = skip ? ["p1"] : ["p1", "p2"];
      for (const [now, expected] of [
        [MONDAY, who],
        [SATURDAY, weekdays ? [] : who]
      ] as const)
        assert.deepEqual(
          await both(rulesOf(draft, s), scheduleFrom(draft, s, TEAM), now),
          { shown: expected, sent: expected },
          now.toISOString()
        );
    });

test('the preset "Weekdays only" does what the switch did', () => {
  const s = { rules: [true, false, true, false] },
    before = draftOf(s, TEAM),
    after = { ...before, ...weekdaysOnly(before) };
  assert.deepEqual(rulesOf(after, s), [true, true, true, false]);
  assert.equal(scheduleFrom(after, { rules: s.rules }, TEAM), undefined, "the team's hours still");
  assert.deepEqual(
    windowFor(after, s, TEAM).week.map(d => d.length > 0),
    [true, true, true, true, true, false, false]
  );
});
