/* Who is in a need (need-people.ts). Invented data only. Run: node --test public/app/ui/need-people.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { addedOf, apart, memberPlaces, fitCols, whoOf } from "./need-people.ts";
import { test as passes } from "./table/rules.ts";
import { APPSERVICE, start as startWords } from "./words.ts";

startWords();

const ada = { id: "app-1" },
  linked = { id: "app-1", bo: { id: "77" } },
  ben = { id: "app-2" };

test("a person linked to the CRM after they were added stays in the need, with their status", () => {
  const n = { added: [{ who: "id:app-1", s: 2, at: "2026-12-01" }], i: 3 };
  assert.deepEqual(memberPlaces([ada, ben], n, true), [0]);
  assert.equal(whoOf(linked), "bo:77");
  assert.deepEqual(memberPlaces([linked, ben], n, true), [0]);
  assert.equal(addedOf(n, linked), n.added[0]);
  assert.equal(addedOf(n, ben), null);
});

test("a need's list, its adds and the ones taken out are read in every stored shape", () => {
  const people = [ada, ben, { id: "app-3", bo: { id: "9" } }, { id: "4" }];
  assert.deepEqual(
    memberPlaces(people, { people: ["bo:9", "id:app-1"], added: ["app-2", 4], i: 1 }, true),
    [0, 1, 2, 3]
  );
  assert.deepEqual(memberPlaces(people, { people: ["bo:9", "id:app-1"], gone: ["id:app-3"], i: 1 }, true), [0]);
  assert.deepEqual(
    memberPlaces(people, { people: [0, 1], i: 0 }, true),
    [],
    "a place names nobody in a real installation"
  );
  assert.deepEqual(memberPlaces(people, { people: [0, 1], gone: [1], i: 1 }, false), [0]);
  assert.deepEqual(memberPlaces(people, { i: 0 }, false), [0, 1, 2, 3]);
  assert.deepEqual(memberPlaces(people, { i: 2 }, false), []);
});

test("a person removed from the app leaves every need, and is back in them once restored", () => {
  const n = { added: ["app-1", "app-2"], i: 1 };
  assert.deepEqual(memberPlaces([ada, ben], n, true, { "app-1": { why: "Removed by you", at: "2026-12-01" } }), [1]);
  assert.deepEqual(memberPlaces([ada, ben], n, true, {}), [0, 1]);
});

test("who is in each of many needs is found without reading every person again for each", () => {
  let read = 0;
  const all = Array.from({ length: 1000 }, (_, i) => ({
      get id() {
        read++;
        return `app-${i}`;
      }
    })),
    needs = Array.from({ length: 100 }, (_, n) => ({
      added: Array.from({ length: 10 }, (_, k) => `app-${n * 10 + k}`),
      i: n
    }));
  assert.deepEqual(
    needs.flatMap(n => memberPlaces(all, n, true)),
    all.map((_, i) => i)
  );
  assert.ok(read < 20_000, `${read} reads of 1,000 people for 100 needs`);
});

test("somebody who joins the list, or takes the place of another, is found at once", () => {
  const all: { id: string }[] = [ada, ben],
    n = { added: ["app-2", "app-9"], i: 1 };
  assert.deepEqual(memberPlaces(all, n, true), [1]);
  all.push({ id: "app-9" });
  assert.deepEqual(memberPlaces(all, n, true), [1, 2]);
});

test("a search that scores: the people the agency knew stand apart from those it scored, first, only when there are both, and no second score", () => {
  type P = { id: string; fit?: { score: number; reason: string } };
  const scored: P = { ...ben, fit: { score: 90, reason: "" } },
    all: P[] = [scored, ada],
    fitOf = (p: P) => p.fit,
    cols = () => fitCols("Match", 100, all, fitOf, p => p.fit?.score ?? null),
    /** whether the score of somebody who has none is at least 70 */
    best = () => passes(cols().at(-1) ?? assert.fail(), { c: "score", op: "gte", v: "70" }, ada);
  assert.deepEqual([apart(all, fitOf), cols().map(c => c.id)], [null, ["fit", "score"]], "the app scores everybody");
  assert.equal(best(), true, "the app's own score is held back until the criteria are confirmed");
  APPSERVICE.searchScores = true;
  const both = apart(all, fitOf);
  assert.deepEqual(both?.opts, ["You know them already", "Found by the people search"]);
  assert.deepEqual([both?.v(ada), both?.v(scored)], both?.opts);
  assert.deepEqual([apart([scored], fitOf), apart([ada], fitOf), cols().map(c => c.id)], [null, null, ["score"]]);
  assert.equal(best(), false, "who the search gave no score is no best match");
  APPSERVICE.searchScores = false;
});
