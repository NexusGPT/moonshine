/* What the Brief says of a need (facts.ts), on invented needs. Run: node --test public/app/ui/need/facts.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { factOf } from "./facts.ts";

/* the few parts of a need the card reads */
const need = (more: object) => JSON.parse(JSON.stringify({ i: 1, ...more })),
  bq = { contact: null, place: null, reference: null, start: null, end: null, due: null, expertise: null, team: null };

test("the place given when the need was made shows, also where its CRM request names none", () => {
  assert.equal(factOf(need({ place: "Brussels" }), "place").said, "Brussels");
  assert.equal(factOf(need({ place: "Brussels", boId: "7", bq }), "place").said, "Brussels");
});

test("the place of the CRM request shows over it, and a typed one over both", () => {
  const n = { place: "Brussels", boId: "7", bq: { ...bq, place: "Ghent" } };
  assert.equal(factOf(need(n), "place").said, "Ghent");
  assert.equal(factOf(need({ ...n, edits: { place: "Namur" } }), "place").said, "Namur");
  assert.equal(factOf(need({ boId: "7", bq }), "place").said, "");
});
