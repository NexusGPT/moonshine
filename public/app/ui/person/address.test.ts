/* The person an address opens stays the same one when the list of people grows. Invented people only.
   Run: node --test public/app/ui/person/address.test.ts */

import assert from "node:assert/strict";
import { test } from "node:test";
import "../screen-need.ts"; /* first: the screens import each other */
import { personOf as inNeed } from "../profile/state.ts";
import { shared } from "../shared.ts";
import { personOf } from "./state.ts";

/* the few parts of a page's object that a test needs */
const part = v => v;

test("an address keeps its person when a colleague's search puts others before them", () => {
  shared.O01 = part(() => ({ real: true, open: { need: "Planner" } }));
  const lena = { id: "found-31", name: "Lena Kestrel" },
    sven = { id: "found-12", name: "Sven Farnham" },
    page = (P: object[], p: string | null) => part({ P, arg: () => p, state: () => "loaded" });
  for (const open of [personOf, inNeed]) {
    assert.equal(open(page([lena], "found-31")), lena);
    assert.equal(open(page([sven, lena], "found-31")), lena);
    assert.equal(open(page([sven, lena], "1")), lena, "a number is a place, as in the sample");
  }
  assert.equal(personOf(page([sven, lena], "found-99")), null, "someone who is gone is not another person");
  assert.equal(personOf(page([sven, lena], null)), sven);
});
