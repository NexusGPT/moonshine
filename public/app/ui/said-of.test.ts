/* A must-have's mark does not wait for a score: a need where nothing counts has none, and its people are still read.
   Invented data only. Run: node --test public/app/ui/said-of.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { sayable } from "./score-of.ts";
import { orderRank } from "./need-order.ts";
import { MUSTS } from "./verdicts.ts";
import { APPSERVICE, start } from "./words.ts";

start();

const must = { id: "m", must: true };
const needs = (pending: boolean, confirmed = true, counted = false) => ({
  scoreOf: () => null,
  critOK: () => (confirmed ? { at: "2026-12-01" } : null),
  model: {
    crit: [must],
    scored: counted ? [{ id: "s" }] : [],
    S: { w: { s: 5 } },
    read: () => ({ pending })
  }
});

test("where nothing counts, a person who was read shows their marks with no score", () => {
  assert.equal(sayable(needs(false), {}, must), true);
});
test("not before they are read, nor before the criteria are confirmed, nor while a score is still to come", () => {
  assert.equal(sayable(needs(true), {}, must), false);
  assert.equal(sayable(needs(false, false), {}, must), false);
  assert.equal(sayable(needs(false, true, true), {}, must), false);
});
test("the order is by must-haves passed, and a person nobody read yet has passed none", () => {
  assert.equal(orderRank(needs(false), {}, MUSTS.met), MUSTS.met);
  assert.ok(orderRank(needs(true), {}, MUSTS.met) > MUSTS.open);
  assert.ok(orderRank(needs(true), {}, MUSTS.met) < MUSTS.failed);
  assert.equal(orderRank(needs(true, true, true), {}, MUSTS.likely), MUSTS.likely);
});

test("where the people search scores, a must-have read before says nothing: no mark, and no place before or after anybody", () => {
  APPSERVICE.searchScores = true;
  try {
    assert.equal(sayable(needs(false), {}, must), false);
    assert.equal(orderRank(needs(true), {}, MUSTS.met), MUSTS.met, "who was never read is not put after who was");
  } finally {
    APPSERVICE.searchScores = false;
  }
});
