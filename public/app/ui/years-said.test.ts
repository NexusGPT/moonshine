import assert from "node:assert/strict";
import { test } from "node:test";
import { yearsSaid } from "./years-said.ts";

test("years not known or 0 are not written", () => {
  assert.deepEqual([null, undefined, 0, 1, 12].map(yearsSaid), ["", "", "", "1 year", "12 years"]);
});
