/* What the Rules tab saves and says (sequences/schedule/model.ts), and the coming days it draws (src/contracts/forecast.ts), on a
   fixed clock. Run: node --test public/app/ui/sequences/schedule-model.test.ts */
import { test } from "node:test";
import assert from "node:assert/strict";
import { forecast } from "../../../../src/contracts/forecast.ts";
import { windowOf } from "../../../../src/contracts/sending.ts";
import { changes, dragged, draftOf, scheduleFrom, spansOf, toWeekdays, windowFor } from "./schedule/model.ts";

const TEAM = { start: "09:00", end: "17:00", time_zone: "Europe/Brussels" };
/* Wednesday 9 December 2026, 16:10 in Brussels */
const NOW = new Date("2026-12-09T15:10:00Z");

test("a draft nobody changed saves no schedule, so the sequence keeps the team's hours", () => {
  assert.equal(scheduleFrom(draftOf({}, TEAM), {}, TEAM), undefined);
  assert.deepEqual(spansOf(windowFor(draftOf({}, TEAM), {}, TEAM))[0], [[540, 1020]]);
});

test("a drag makes a stretch or moves one end, in quarter hours, and joins what touches", () => {
  assert.deepEqual(dragged([], { kind: "new", at: 601 }, 482), [[480, 600]]);
  assert.deepEqual(dragged([[480, 720]], { kind: "to", span: [480, 720] }, 700), [[480, 705]]);
  assert.deepEqual(dragged([[480, 720]], { kind: "from", span: [480, 720] }, 900), [[705, 720]]);
  assert.deepEqual(
    dragged(
      [
        [480, 720],
        [780, 900]
      ],
      { kind: "to", span: [480, 720] },
      800
    ),
    [[480, 900]]
  );
  assert.deepEqual(
    toWeekdays([[[540, 600]], [], [], [], [], [], []], 0).map(d => d.length),
    [1, 1, 1, 1, 1, 0, 0]
  );
});

test("the change is said with the moment the next message moves to, counted from the same window the job reads", () => {
  const before = draftOf({}, TEAM),
    week = Array.from({ length: 7 }, (_, d): [number, number][] => (d === 0 ? [[540, 660]] : [])),
    said = changes({}, before, { ...before, week, perDay: 10 }, TEAM, {
      now: NOW,
      waiting: { people: 12, day: "2026-12-09" },
      from: null
    });
  assert.equal(said[0], "12 people waiting: next message moves from today 16:10 to Monday 09:00");
  assert.equal(said[1], "Hours: Mon to Fri, 09:00 to 17:00, now Mon, 09:00 to 11:00");
  assert.equal(said[2], "Messages a day: no limit, now 10");
  assert.deepEqual(
    changes({}, before, before, TEAM, { now: NOW, waiting: { people: 1, day: null }, from: "Omar" }),
    []
  );
});

test("the coming days follow the hours, the days off, the daily limits and the steps' waits", () => {
  const ask = (more: object, schedule: object = {}) =>
    forecast({
      steps: [
        { ch: "inv", d: 0 },
        { ch: "msg", d: 3 }
      ],
      waiting: ["a", "b", "c"].map(id => ({ id, step: 0, due: "2026-12-09" })),
      window: windowOf({ schedule }, TEAM),
      now: NOW,
      perDay: null,
      newPerDay: null,
      today: { sent: 0, started: 0 },
      team: { limits: {}, used: {} },
      ...more
    });
  const read = (f: ReturnType<typeof ask>) =>
    Object.entries(f.days).map(([day, x]) => `${day.slice(5)} ${x.first.length}+${x.follow.length}`);
  /* Saturday and Sunday closed: the follow-up of Wednesday's first goes on Monday */
  assert.deepEqual(read(ask({})), ["12-09 3+0", "12-14 0+3"]);
  const slow = ask({ perDay: 2 });
  assert.deepEqual(read(slow), ["12-09 2+0", "12-10 1+0", "12-14 0+2", "12-15 0+1"]);
  assert.equal(slow.allStarted, "2026-12-10");
  assert.equal(slow.last, "2026-12-15");
  assert.deepEqual(read(ask({ newPerDay: 1, today: { sent: 1, started: 1 } }))[0], "12-10 1+0");
  assert.deepEqual(read(ask({}, { daysOff: ["2026-12-09", "2026-12-14"] })), ["12-10 3+0", "12-15 0+3"]);
  assert.deepEqual(read(ask({}, { week: [[], [], [], [], [], [], []] })), []);
});
