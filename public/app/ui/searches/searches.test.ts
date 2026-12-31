/* The searches of a need: how a schedule is written and read back, and what a change of the criteria keeps.
   Run: node --test public/app/ui/searches/searches.test.ts */

import assert from "node:assert/strict";
import { test } from "node:test";
import { searchOK } from "../data.ts";
import { dayAhead } from "../need-dates.ts";
import { shared } from "../shared.ts";
import { start } from "../words.ts";
import { priceOf } from "./cost.ts";
import { editCrit } from "./edit.ts";
import { matchApp } from "./in-app.ts";
import { freshCopy } from "./keep.ts";
import { addMsg } from "./need-add.ts";
import { clockSaid, nextOfNeed, nextRuns, readSched, schedSaid, schedText, timeWords, withRep } from "./schedule.ts";

start(); /* the sending hours, whose zone the runs are read in */
/* the few parts of a page's object that a test needs */
const part = v => v;
test("a schedule reads back from its own words", () => {
  for (const f of [
    { rep: "week", n: 1, days: [0, 1, 2, 3, 4], at: "07:00" },
    { rep: "week", n: 2, days: [0, 3], at: "07:00" },
    { rep: "day", n: 3, at: "08:00" },
    { rep: "month", n: 3, dom: 1, at: "12:00" }
  ])
    assert.deepEqual(readSched(schedText(f)), f, schedText(f));
  assert.equal(readSched("soon"), null, "words that name no time to run at");
});

test("a search says its schedule from the schedule, not from words kept before it ran", () => {
  const f = { rep: "once", n: 1, date: "2026-12-02", at: "07:00" };
  assert.equal(schedSaid(part({ sched: "Tomorrow 07:00, once", f })), "Once, 2 December");
  assert.equal(schedSaid(part({ sched: "Weekly Monday 09:00" })), "Weekly Monday 09:00", "one kept with words only");
});

test("a search that ran shows its people, also when it was made before its criteria were confirmed with the need", () => {
  const at = "2026-12-02T06:00:00.000Z";
  assert.equal(searchOK(part({ at, run: { id: "run-invented" } }))?.at, at);
  assert.equal(searchOK(part({ at })), null, "one that never ran waits for the person");
  assert.equal(searchOK(part({ at, ok: null, run: { id: "run-invented" } })), null);
});

test("another way to repeat brings what it needs, and drops the days that window does not show", () => {
  const f = withRep({ rep: "day", n: 1, at: "07:00", only: [1] }, { rep: "week" });
  assert.deepEqual([f.days, "only" in f], [[0], false]);
});

test("a paused, an archived and an unfinished search have no next run", () => {
  const f = part({ rep: "day", n: 1, at: "07:00" });
  assert.equal(
    nextOfNeed([part({ f, paused: true }), part({ f, archived: true }), part({ f, draft: true })], null),
    "None"
  );
  assert.notEqual(nextOfNeed([part({ f })], null), "None");
  assert.equal(nextOfNeed([part({ f })], null, part({ state: "paused" })), "None", "nor any of a paused need");
});

test("a search booked once for a day has that as its next run, and none once it is past", () => {
  const on = (days: number) => ({
    rep: "once",
    n: 1,
    at: "07:00",
    date: dayAhead(days, 0, 0).toLocaleDateString("en-CA")
  });
  assert.match(nextOfNeed([part({ f: on(2) })], null), /07:00$/);
  assert.equal(nextOfNeed([part({ f: on(-2) })], null), "None");
});

test("the price of a run is never more than its own limit", () => {
  assert.equal(priceOf(null, 40), "A run takes up to 40 people: up to 40 credits.");
  assert.equal(priceOf(900, 40), "900 people match. A run takes the first 40: 40 credits.");
  assert.equal(priceOf(12, 40), "12 people match. A run takes all of them: 12 credits.");
});

test("a choice is said by the step the people are at: a found person was in the need before it", () => {
  const to = { need: part({}), added: 1, had: 0 };
  assert.equal(addMsg(to, "Invented Person", 1), "Invented Person: Selected");
  assert.equal(addMsg({ ...to, added: 3, had: 2 }, null, 5), "Selected: 3 people, 2 already there");
  assert.equal(addMsg({ ...to, added: 0, had: 1 }, "Invented Person", 1), "Already at Selected: Invented Person");
});

test("the next run is said in the hour that was chosen, whatever the clock of the browser", () => {
  const f = { rep: "day", n: 1, at: "07:00" };
  for (const zone of ["Asia/Tokyo", "America/New_York"]) {
    process.env.TZ = zone;
    assert.ok(
      nextRuns(f, 0).every(t => t.endsWith("07:00")),
      zone
    );
  }
});

test("a run is said as the day it is read, never Today for ever, on the clock of the next run whatever the browser's", () => {
  const on = (day: string) => new Date(`2026-12-${day}:00.000Z`),
    ran = "2026-12-23T23:30:00.000Z"; /* 00:30 on the 24th in Brussels */
  for (const zone of ["Asia/Tokyo", "America/New_York"]) {
    process.env.TZ = zone;
    assert.equal(timeWords(ran, on("24T22:00")), "Today 00:30", zone);
    assert.equal(timeWords(ran, on("24T23:30")), "Yesterday 00:30", zone);
    assert.equal(timeWords(ran, on("30T09:00")), "24 December 00:30", zone);
    assert.equal(timeWords("2026-12-23 07:00", on("30T09:00")), "23 December 07:00", "as the job wrote it before");
    assert.equal(timeWords("2026-12-28", on("28T09:00")), "28 December");
    assert.equal(clockSaid(), "Brussels time", zone);
  }
  assert.equal(timeWords("Not run yet"), "Not run yet");
  process.env.TZ = "Europe/Paris";
  assert.equal(clockSaid(), "", "a browser on the same hour is told nothing");
});

test("a change of the criteria is kept with the search once, and nothing runs by itself", () => {
  let asked = 0,
    drawn = 0;
  Object.defineProperty(globalThis, "fetch", { value: () => asked++, configurable: true });
  const X = part({ groups: [{ id: "titles", l: "Job titles", ic: "briefcase" }], searches: [{}], save() {} }),
    S = part({ at: 0, crit: [] }),
    K = part({ redraw: () => drawn++ });
  Object.assign(shared, { O01: () => X });
  editCrit(K, X, S, { add: ["titles", ["Planner", "planner"]] });
  assert.deepEqual(S.crit[0].inc, ["Planner"]);
  assert.deepEqual(X.searches[0].fields.titles.inc, ["Planner"]);
  editCrit(K, X, S, { del: ["titles", "Planner"] });
  assert.deepEqual(S.crit, [], "a field with nothing left goes");
  assert.deepEqual([asked, drawn], [0, 2]);
});

test("the people already here are found when they speak every language asked for, or any one of them", () => {
  const people = [["Dutch"], ["Dutch", "English"], ["French"]].map(l => ({ languages: l.map(name => ({ name })) })),
    crit = [{ id: "lang", l: "", ic: "", inc: ["Dutch", "English"], exc: [], range: null }],
    found = (when: { lang: string } | null) =>
      matchApp(part({ P: people }), part({ scoreOf: () => 0 }), { crit, when }).length;
  assert.deepEqual([found({ lang: "all" }), found({ lang: "any" }), found(null)], [1, 2, 2]);
});

test("a copy of a search starts with nothing of the original's runs, so its run writes its own people", () => {
  const original = part({
    name: "Planners",
    pdlRawKey: "raw-original",
    pdlPeople: [{ id: "p1" }],
    pdlMiss: { t: "none" },
    run: { id: "run-1", status: "done" },
    runKey: "asked-1",
    readAt: 5,
    fields: { titles: { inc: ["Planner"] } }
  });
  const copy = freshCopy(original);
  for (const k of ["pdlRawKey", "pdlPeople", "pdlMiss", "run", "runKey", "readAt"]) assert.equal(k in copy, false, k);
  assert.deepEqual(copy.fields, original.fields, "what it asks stays");
  assert.equal(original.pdlRawKey, "raw-original", "the original is not touched");
});
