/* The pure rules of the assessment sheet (invented criteria). */

import assert from "node:assert/strict";
import { test } from "node:test";
import { markOf, preview, sentLevels, weighed } from "./assess-logic.ts";

test("the levels of a scored criterion are sent, a must and an empty level send none", () => {
  const levels = [
    { s: 10, t: "Led it" },
    { s: 4, t: "  " },
    { s: 1, t: "Nothing" }
  ];
  assert.deepEqual(sentLevels(false, levels), [
    { s: 10, t: "Led it" },
    { s: 1, t: "Nothing" }
  ]);
  assert.deepEqual(sentLevels(true, levels), []);
  assert.deepEqual(sentLevels(false, []), []);
});

test("a criterion takes its mark from its subject, a must stays dark", () => {
  assert.equal(markOf("French and Dutch", "nice").icon, "languages");
  assert.equal(markOf("Data warehouse", "nice").icon, "database");
  assert.notEqual(markOf("French", "nice").hue, markOf("Data warehouse", "nice").hue);
  assert.equal(markOf("French", "must").hue, markOf("Data warehouse", "must").hue);
});

test("one weight moves and the others share the rest of 100", () => {
  const out = weighed(
    [
      { id: "a", weight: 50 },
      { id: "b", weight: 30 },
      { id: "c", weight: 20 }
    ],
    "a",
    70
  );
  assert.deepEqual(out, { a: 70, b: 18, c: 12 });
});

test("the score of a draft is the points over the weights, 0 with none", () => {
  const points = (id: string, w: number) => (id === "a" ? w : w / 2);
  assert.equal(preview({ a: 60, b: 40 }, points), 80);
  assert.equal(preview({}, points), 0);
});

test("each ready-made point has a mark and a colour of its own, in the list and once it is added", () => {
  const names = ["Stakeholder management", "Analytical", "Rigour", "Autonomy", "Leadership", "Written communication"],
    marks = names.map(n => markOf(n, "nice"));
  assert.equal(new Set(marks.map(m => m.icon)).size, 6);
  assert.equal(new Set(marks.map(m => m.hue)).size, 6);
  for (const [i, n] of names.entries())
    for (const kind of ["must", "important", "ask"] as const) assert.deepEqual(markOf(n, kind), marks[i]);
});
