/* The one score of a person, when the people search scores whom it finds. Invented people only.
   Run: node --test public/app/ui/search-score.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Person } from "../../../src/screen-types.ts";
import { foundScore, knownAs, scoresOf, searchScores } from "./search-score.ts";
import { APPSERVICE, start } from "./words.ts";

start();
const person = (id: string, more: object = {}): Person => Object.assign(Object.create(null), { id, ...more });
const mark = (who: string, more: object = {}) => ({
  ...{ who, mode: "real", status: "Found", s: 0, search: null, at: "", by: null },
  ...more
});
const need = {
  added: [
    mark("id:pdl-1", { fit: { score: 91.6, reason: "Runs payroll at an insurer." } }),
    mark("id:pdl-2", { fit: { score: null, reason: "" } }),
    mark("bo:7"),
    mark("id:pdl-4", { known: { by: "Robin", on: "2026-11-02" } })
  ]
};

test("a person has the score the search gave them for this need, and none when it gave none", () => {
  assert.deepEqual(
    [person("pdl-1"), person("pdl-2"), person("x", { bo: { id: 7 } }), person("pdl-9")].map(p => foundScore(need, p)),
    [92, null, null, null]
  );
});

test("somebody without a score says where they are known from", () => {
  assert.deepEqual(
    [
      knownAs(need, person("x", { bo: { id: 7 } }), true),
      knownAs(need, person("pdl-4"), false),
      knownAs(need, person("pdl-9"), false)
    ],
    ["In the CRM", "Found before", "Not scored"]
  );
});

test("only a search that says it scores is taken at its word", () => {
  assert.equal(searchScores(), false);
  APPSERVICE.searchScores = true;
  assert.equal(searchScores(), true);
  APPSERVICE.searchScores = false;
});

test("the ring shows the score of the need that is asked, also of somebody who joined it a moment ago", () => {
  const rings: (number | null)[] = [],
    K = Object.assign(Object.create(null), { ring: (p: Person) => String(rings.push(p.score)) }),
    X = Object.assign(Object.create(null), { open: need }),
    found = person("pdl-1", { score: null });
  Object.assign(
    X,
    scoresOf(K, X, {
      critOK: () => null,
      noAi: () => false,
      askFor: () => assert.fail("the app's own AI reads nobody")
    })
  );
  APPSERVICE.searchScores = true;
  assert.equal(X.scoreOf(found), 92);
  X.ringOf(found);
  assert.deepEqual(rings, [92]);
  assert.match(X.ringOf(person("pdl-4")), /data-noscore/);
  assert.equal(X.critLine(), "", "no criterion has to be confirmed first");
  APPSERVICE.searchScores = false;
  assert.equal(X.scoreOf(found), null);
});
