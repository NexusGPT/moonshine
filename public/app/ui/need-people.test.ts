/* Who is in a need (need-people.ts). Invented data only. Run: node --test public/app/ui/need-people.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { foundScore, addedOf, memberPlaces, namedOwners, nextToJudge, whoOf } from "./need-people.ts";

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

test("the recruiters shown are the entries with a name; a bare name is read as one, a nameless entry is left out", () => {
  const own = [{ n: "Ada Invented", i: "AI" }, "Ben Invented", {}, null, { me: true }, ""];
  assert.deepEqual(namedOwners(own), [
    { n: "Ada Invented", i: "AI" },
    { n: "Ben Invented", i: "BI" }
  ]);
  assert.deepEqual(namedOwners(undefined), []);
});

test("after a verdict comes the next person of the list as it was opened who has none; nobody judged comes back", () => {
  const walk = [10, 11, 12, 13, 14];
  const judged =
    (...ids: number[]) =>
    (i: number) =>
      ids.includes(i);
  assert.equal(nextToJudge(walk, 10, judged(10, 11)), 12, "the one already judged is passed over");
  assert.equal(nextToJudge(walk, 14, judged(14)), undefined, "after the last one there is nobody: no way back");
  assert.equal(nextToJudge(walk, 12, judged(10, 11, 12, 13, 14)), undefined);
});

test("the score a people search gave for one need is not said of another that holds the same person", () => {
  const p = { id: "pdl-1", fit: { score: 92 } },
    found = { added: [{ id: "pdl-1", fit: { score: 91.6 } }] },
    other = { added: [{ id: "pdl-1", s: 0 }] };
  assert.deepEqual([foundScore(found, p), foundScore(other, p), foundScore(null, p)], [92, null, null]);
});
