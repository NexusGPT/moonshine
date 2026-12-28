/* A town with its country is one place, wherever a place is typed or read: a new need's text, New search's sentence, a place field, the
   request to the people search and the people already here. Invented needs only.
   Run: node --test public/app/ui/town-country.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Needs } from "../../../src/screen-types.ts";
import type { DetSpan } from "./search/types.ts";

const listed = ["Antwerp Area, Belgium", "Paris Area, France", "Brussels Area, Belgium"].map(v => ({ v })),
  plain = { addEventListener() {}, body: { dataset: {} } };
for (const [name, value] of Object.entries({
  window: { ...plain, O01LISTS: { loc: { values: listed } } },
  document: plain,
  addEventListener() {},
  location: { search: "?nostore=1" },
  fetch: async () => Response.json({})
}))
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
const { localSearch } = await import("./newneed/text.ts"),
  { spans } = await import("./search/marks.ts"),
  { readSentence } = await import("./searches/read-sentence.ts"),
  { listVal } = await import("./searches/body.ts"),
  { TEST } = await import("./searches/in-app.ts"),
  picker = await import("./place-pick.ts");
picker.start();

const needPlaces = (text: string) => localSearch(text)?.location.map(p => p.from);
const groups: Needs["groups"] = [];
const marksOf = (text: string) => {
  const all: DetSpan[] = spans(text);
  return all.filter(x => !x.i).map(x => x.v); /* the first field is the location */
};
const boxPlaces = (text: string) => ({
  shown: marksOf(text),
  asked: readSentence(JSON.parse(JSON.stringify({ groups })), text).find(c => c.id === "loc")?.inc
});

test("a new need's text: a town with its country is one place, two countries stay two", () => {
  assert.deepEqual(needPlaces("Data engineer in Antwerp, Belgium. Python."), ["Antwerp, Belgium"]);
  assert.deepEqual(needPlaces("A planner in Berlin, Germany"), ["Berlin, Germany"]);
  assert.deepEqual(needPlaces("Somebody in Belgium, Luxembourg"), ["Belgium", "Luxembourg"]);
  assert.deepEqual(
    needPlaces("Somebody in Brussels, Luxembourg"),
    ["Brussels", "Luxembourg"],
    "a town of another country"
  );
});

test("New search's sentence shows and asks the town with its country as one place", () => {
  assert.deepEqual(boxPlaces("planners in Antwerp, Belgium who speak Dutch"), {
    shown: ["Antwerp, Belgium"],
    asked: ["Antwerp, Belgium"]
  });
  assert.deepEqual(boxPlaces("planners in Antwerp who speak Dutch"), { shown: ["Antwerp"], asked: ["Antwerp"] });
});

test("a place field: Enter keeps a town with its country whole, and cuts the rest at each comma", () => {
  const typed = (value: string) =>
    picker.O01PK.valuesOf(Object.assign(JSON.parse("{}"), { value, hasAttribute: (n: string) => n === "data-o01pk" }));
  assert.deepEqual(typed("Antwerp, Belgium"), ["Antwerp, Belgium"]);
  assert.deepEqual(typed("Ghent, Lyon, France; Bonn"), ["Ghent", "Lyon, France", "Bonn"]);
});

test("the people search's own list and the people already here are asked for the town, in that country", () => {
  assert.equal(listVal("loc", "Paris, France"), "Paris Area, France");
  assert.equal(listVal("loc", "Paris"), "Paris Area, France");
  const found = (location: string) =>
    TEST.loc(JSON.parse(JSON.stringify({ location })), "Antwerp, Belgium", JSON.parse("{}"));
  assert.deepEqual(["Antwerp, Flanders, Belgium", "Ghent, Belgium"].map(found), [true, false]);
});
