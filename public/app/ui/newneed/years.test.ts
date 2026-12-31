import assert from "node:assert/strict";
import { test } from "node:test";
import { rangeIn, rangeName } from "./years.ts";

test("a range of years is read in any of its forms", () => {
  for (const said of [
    "2-5 years",
    "2 – 5 years",
    "2 to 5 years",
    "two to five years",
    "between 2 and 5 years of experience",
    "Between two and five yrs"
  ]) {
    const r = rangeIn(`We need ${said}.`);
    assert.deepEqual([r?.min, r?.max], [2, 5], said);
    assert.equal(r && rangeName(r), "2 to 5 years of experience");
  }
});

test("a single number, a backward range and other figures are no range", () => {
  for (const said of [
    "5 years of experience",
    "5 to 2 years",
    "a budget of 2 to 5 million",
    "open 9 to 5",
    "A project of 2 to 3 years"
  ])
    assert.equal(rangeIn(said), null, said);
});

test("a range in a line that names the work still asks it of the person", () => {
  assert.equal(rangeIn("2-5 years in contract or claim work.")?.max, 5);
  assert.equal(rangeIn("2 to 3 years contract, then permanent"), null);
});
