/* A draft of before that is offered, and a new one typed beside it (invented values). Run: node --test public/app/ui/newneed/offer.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { offerGivesWay, S } from "./state.ts";

test("the offer stays while nothing is typed, whatever is drawn or looked at", () => {
  S.offer = { title: "Invented need" };
  offerGivesWay();
  S.seen = { search: true };
  offerGivesWay();
  assert.deepEqual(S.offer, { title: "Invented need" });
});

test("the first fact typed starts the new draft: the offer goes, and the two are never mixed", () => {
  for (const fact of [{ jd: "a" }, { place: "Ghent" }, { closes: "2027-01-31" }]) {
    S.offer = { title: "Invented need" };
    offerGivesWay();
    Object.assign(S, fact);
    offerGivesWay();
    assert.equal(S.offer, null, JSON.stringify(fact));
  }
});
