/* What a reading of the job description takes the place of: a search the person set stays, an empty one is nobody's. Invented data only.
   Run: node --test public/app/ui/newneed/read.test.ts */
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { openPage } from "../tests/open-page.ts";

await openPage({});
const { handEdited, takeReading } = await import("./read.ts"),
  { searchSet } = await import("./draft-search.ts"),
  { readSearchForm } = await import("./search.ts"),
  { restart, S } = await import("./state.ts");

const answer = () => ({
  title: "Crane planner",
  criteria: [],
  search: { keywords: [{ concept: "Crane", en: ["crane"] }] }
});
beforeEach(() => {
  restart();
  S.jd = "We look for a crane planner.";
});

test("a window of the search saved empty is not the person's own search: the reading fills it", () => {
  Object.assign(S, { srch: readSearchForm(), sfields: {} });
  assert.equal(handEdited(), false);
  assert.equal(takeReading(answer(), false), false, "nothing was kept as the person set it");
  assert.equal(S.sfields, null);
  assert.equal(searchSet(), true, "the search is the one of the text");
});

test("a search the person set stays over a reading", () => {
  const sfields = { kw: { inc: ["Quay"], exc: [], range: null } };
  Object.assign(S, { srch: readSearchForm(), sfields });
  assert.equal(handEdited(), true);
  assert.equal(takeReading(answer(), false), true);
  assert.deepEqual(S.sfields, sfields);
});
