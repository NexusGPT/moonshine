/* An old document's headings, lists and ticks stay readable in the one text of the Brief: nothing is lost on the first edit.
   Invented data only. Run: node --test public/app/ui/need-doc/plain.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { plainText, written } from "./plain.ts";

const DOC = [
  { id: "job", t: "job", x: "Field sales lead for the north." },
  { id: "h", t: "h2", x: "What you do" },
  { id: "u1", t: "ul", x: "Call on retail chains" },
  { id: "u2", t: "ul", x: "Own the pipeline" },
  { id: "o1", t: "ol", x: "First interview" },
  { id: "o2", t: "ol", x: "Second interview" },
  { id: "t1", t: "todo", x: "Confirm the budget", c: true },
  { id: "t2", t: "todo", x: "Ask the start date", c: false },
  { id: "q", t: "quote", x: "We need somebody who drives." },
  { id: "crit", t: "crit" },
  { id: "d", t: "div" },
  { id: "f", t: "file", fid: "f1" }
];

test("headings, lists and ticks of an old document are one readable text", () => {
  assert.equal(
    plainText(DOC),
    [
      "Field sales lead for the north.",
      "What you do",
      "- Call on retail chains\n- Own the pipeline",
      "1. First interview\n2. Second interview",
      "[x] Confirm the budget\n[ ] Ask the start date",
      "We need somebody who drives."
    ].join("\n\n")
  );
});

test("what is no text stays in the document", () => {
  assert.deepEqual(
    DOC.filter(b => !written(b)).map(b => b.id),
    ["crit", "d", "f"]
  );
});
