/* The typed cells without a page: how text becomes a value, how a change is written and taken back, what a paste, a fill
   and an emptying write, and what a phrase of the search reads as. Invented data only. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { copyText, emptyEdits, fillEdits, pasteEdits, type Writable, writer } from "./change.ts";
import { dateOf, numberOf, read, say, total, wrong } from "./kinds.ts";
import { finish, offersFor } from "./offers.ts";
import { readPhrase } from "./phrases.ts";

const TODAY = new Date(2026, 11, 31);

test("a date is read as written, and a day that does not exist is refused", () => {
  assert.equal(dateOf("12 January", TODAY), "2027-01-12");
  assert.equal(dateOf("20 Dec", TODAY), "2026-12-20");
  assert.equal(dateOf("tomorrow", TODAY), "2027-01-01");
  assert.equal(dateOf("31 February 2027", TODAY), null);
  assert.equal(dateOf("blue", TODAY), null);
});

test("a number keeps its sign of money and its thousands out", () => {
  assert.equal(numberOf("82,000 €"), 82000);
  assert.equal(numberOf("12,5"), 12.5);
  assert.equal(numberOf("many"), null);
  assert.equal(say("pct", 45), "45%");
});

test("a text that does not fit its column is refused", () => {
  assert.match(wrong("email", "nadia@"), /not an email/);
  assert.equal(wrong("phone", "+44 7700 900099"), "");
  assert.equal(read("one", "moon", [{ id: "a", label: "Sourced" }]), undefined);
  assert.equal(read("per", "cam", [{ id: "c", label: "Camille Rostavane" }]), undefined);
  assert.equal(read("per", "camille", [{ id: "c", label: "Camille Rostavane" }]), "Camille Rostavane");
  assert.deepEqual(read("many", "a, b", [], true), ["a", "b"]);
});

test("totals leave the empty cells out of the figure", () => {
  assert.equal(total("avg", [10, null, 20]), "15");
  assert.equal(total("pc", [10, null]), "50%");
  assert.equal(total("max", [null]), "–");
});

type L = { id: number; step: string; note: string; tags: string[] };
const lines = (): L[] => [
  { id: 1, step: "Sourced", note: "a", tags: ["x"] },
  { id: 2, step: "Replied", note: "b", tags: [] },
  { id: 3, step: "Sourced", note: "c", tags: [] }
];
function setup() {
  const rows = lines(),
    saved: string[] = [],
    save = (changes: { row: L; col: string }[]) => {
      saved.push(changes.map(c => `${c.row.id}:${c.col}`).join());
    },
    cols: Writable<L>[] = [
      {
        id: "step",
        kind: "one",
        options: () => ["Sourced", "Replied"],
        v: r => r.step,
        set: (r, v) => {
          r.step = String(v);
        },
        save
      },
      {
        id: "note",
        kind: "text",
        v: r => r.note,
        set: (r, v) => {
          r.note = String(v);
        },
        save
      },
      { id: "fit", kind: "num", v: () => 5 }
    ],
    W = writer<L>({
      line: id => rows.find(r => r.id === id),
      column: id => cols.find(c => c.id === id),
      changed: () => {},
      refused: () => {}
    });
  return { rows, saved, cols, W };
}
const id = (r: L) => r.id;

test("a change is written once, saved once, taken back and done again", () => {
  const { rows, saved, W } = setup();
  assert.equal(
    W.write([
      { id: 1, col: "note", value: "z" },
      { id: 1, col: "step", value: "Sourced" },
      { id: 2, col: "note", value: "z" }
    ]),
    2
  );
  assert.deepEqual(saved, ["1:note,2:note"]);
  assert.equal(W.undo(), true);
  assert.deepEqual(
    rows.map(r => r.note),
    ["a", "b", "c"]
  );
  assert.equal(W.redo(), true);
  assert.deepEqual(
    rows.map(r => r.note),
    ["z", "z", "c"]
  );
  assert.equal(W.redo(), false);
});

test("a server that refuses puts the old values back", async () => {
  const rows = lines(),
    said: string[] = [],
    W = writer<L>({
      line: i => rows.find(r => r.id === i),
      column: () => ({
        id: "note",
        kind: "text",
        v: r => r.note,
        set: (r, v) => {
          r.note = String(v);
        },
        save: () => Promise.reject(new Error("not saved"))
      }),
      changed: () => {},
      refused: why => void said.push(why)
    });
  W.write([{ id: 1, col: "note", value: "z" }]);
  await new Promise(r => setTimeout(r, 0));
  assert.equal(rows[0].note, "a");
  assert.deepEqual(said, ["not saved"]);
});

test("copied cells paste over more lines; a value that does not fit is skipped", () => {
  const { rows, cols } = setup();
  assert.equal(copyText([rows[1]], cols.slice(0, 2)), "Replied\tb");
  const one = pasteEdits({ text: "Replied", rows, cols, id, at: { row: 0, col: 0, rows: 3, cols: 1 } });
  assert.equal(one.edits.length, 3);
  const block = pasteEdits({ text: "Moon\tx\n", rows, cols, id, at: { row: 0, col: 0, rows: 1, cols: 1 } });
  assert.deepEqual(block.edits, [{ id: 1, col: "note", value: "x" }]);
  assert.equal(block.skipped, 1);
  const read = pasteEdits({ text: "9", rows, cols, id, at: { row: 0, col: 2, rows: 1, cols: 1 } });
  assert.equal(read.skipped, 1);
});

test("fill repeats the chosen lines downward, and emptying leaves what is empty", () => {
  const { rows, cols } = setup();
  const F = fillEdits([rows[0], rows[1]], [rows[2]], cols, id);
  assert.deepEqual(F.edits[0], { id: 3, col: "step", value: "Sourced" });
  assert.equal(F.skipped, 1);
  assert.equal(emptyEdits(rows, [cols[1], cols[2]], id).length, 3);
});

test("a phrase reads as filters, what is left stays a word", () => {
  const cols = [
    { id: "la", l: "Language", t: "list", options: ["French", "Dutch"] },
    { id: "place", l: "Place", t: "text", options: ["Brussels"] },
    { id: "need", l: "Need", t: "list", options: ["HSE Advisor"] },
    { id: "exp", l: "Experience", t: "num", u: "years", options: [] },
    { id: "phone", l: "Phone", t: "text", options: [] }
  ];
  const r = readPhrase("french and dutch in brussels, 9 years, not hse advisor", cols);
  assert.deepEqual(r.f.map(f => `${f.c}:${f.op}:${[f.v].flat().join("+")}`).sort(), [
    "exp:gte:9",
    "la:in:French+Dutch",
    "need:out:HSE Advisor",
    "place:in:Brussels"
  ]);
  assert.equal(r.rest, "");
  assert.deepEqual(
    readPhrase("claims under 6 years no phone", cols)
      .f.map(f => f.op)
      .sort(),
    ["empty", "lte"]
  );
  assert.deepEqual(readPhrase("claims", cols), { f: [], rest: "claims" });
});

test("the search offers values, people and columns, and finishes a word", () => {
  const cols = [
    { id: "place", l: "Place", t: "text", options: ["Antwerp", "Ghent"] },
    { id: "need", l: "Need", t: "list", options: ["Bid Manager"] }
  ];
  const offers = offersFor({ text: "antw", cols, people: [{ id: 1, name: "Antwan Peeters" }], count: () => 3 });
  assert.deepEqual(
    offers.map(o => `${o.kind}:${o.label}`),
    ["value:Antwerp", "person:Antwan Peeters"]
  );
  assert.equal(finish("claims antw", cols), "claims antwerp ");
  assert.equal(finish("bid man", cols), "bid manager ");
  assert.equal(finish("zz", cols), null);
  assert.deepEqual(
    offersFor({ text: "", cols, people: [], count: () => 0 }).map(o => o.kind),
    ["field", "field"]
  );
});
