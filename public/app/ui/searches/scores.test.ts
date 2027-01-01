/* The scores of a search opened again: its people are short lines, too little for the AI to judge. Invented data only.
   Run: node --test public/app/ui/searches/scores.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { shared } from "../shared.ts";
import { data, sc } from "./base.ts";
import { listLine } from "./keep.ts";
import { takeScores } from "./need-add.ts";
import { MUSTS } from "../verdicts.ts";
import { isOut, mustRankOf, rowsOf } from "./rows.ts";
import { APPSERVICE, start } from "../words.ts";

start();
/* the few parts of a page's object that a test needs */
const part = v => v;

test("a search opened again shows the score its people have in the need, and asks for the ones nobody read", () => {
  const held = [
      { id: "pdl-1", pdl: true, xf: 1, score: 61, rank: MUSTS.open },
      { id: "pdl-2", pdl: true, xf: 1, score: null, rank: 0 },
      { id: "pdl-3", pdl: true, xf: 1, score: 20, rank: MUSTS.failed }
    ],
    asked: string[] = [],
    lines = ["pdl-1", "pdl-2", "pdl-3", "pdl-9"].map(id => part({ id, pdl: true, lite: true, computed: false })),
    K = part({ P: held }),
    S = part({ people: lines });
  shared.O01 = part(() => ({
    critOK: () => true,
    model: { mustRank: p => p.rank },
    scoreOf: p => {
      if (p.score == null) asked.push(p.id);
      return p.score;
    }
  }));
  assert.equal(takeScores(K, S), true);
  assert.deepEqual(
    lines.map(p => (p.computed ? p.score : "–")),
    [61, "–", 20, "–"],
    "one the need does not hold stays without a score"
  );
  assert.deepEqual(asked, ["pdl-2"]);
  assert.equal(mustRankOf(K, lines[2]), MUSTS.failed, "a must-have failed in the need is failed here");
  assert.equal(takeScores(K, S), false, "nothing new: the page is not drawn again");
});

test("the first search of a need lists the need's own people: in the order of our score, not of the people search's", () => {
  /* the page keeps them as found people, with a score that no list of a search worked out */
  const found = [
      { id: "pdl-a", pdl: true, xf: 1, score: 21, rank: MUSTS.open, fit: { score: 88 } },
      { id: "pdl-b", pdl: true, xf: 1, score: 50, rank: MUSTS.open, fit: { score: 23 } },
      { id: "pdl-c", pdl: true, xf: 1, score: 61, rank: MUSTS.failed, fit: { score: 94 } },
      { id: "pdl-d", pdl: true, xf: 1, score: 30, rank: MUSTS.open, fit: { score: 48 } },
      { id: "pdl-e", pdl: true, xf: 1, score: 77, rank: MUSTS.likely, fit: { score: 40 } },
      { id: "pdl-f", pdl: true, xf: 1, score: 12, rank: MUSTS.met, fit: { score: 12 } }
    ].map(part),
    K = part({ P: found }),
    S = part({ k: "x0", people: found, crit: [] });
  assert.deepEqual(
    rowsOf(K, S).map(p => sc(K, p)),
    [12, 77, 50, 30, 21, 61],
    "who meets every must-have, then one only likely, then one open; a failed one comes last, whatever its score"
  );
  assert.deepEqual(
    found.map(p => isOut(K, p)),
    [false, false, true, false, false, false],
    "only a failed one is out of the list"
  );
});

test("a people search that scores gives the one score: ours is not shown, and no must-have moves anybody", () => {
  APPSERVICE.searchScores = true;
  const people = [
      { id: "pdl-a", pdl: true, score: 99, rank: MUSTS.failed, fit: { score: 88 } },
      { id: "pdl-b", pdl: true, score: 10, rank: MUSTS.met, fit: { score: 91.6 } },
      { id: "pdl-c", pdl: true, score: 50, rank: MUSTS.met }
    ].map(part),
    K = part({ P: people });
  try {
    assert.deepEqual(
      people.map(p => sc(K, p)),
      [88, 92, null],
      "one it did not score has none, not ours"
    );
    assert.deepEqual(
      people.map(p => isOut(K, p)),
      [false, false, false]
    );
  } finally {
    APPSERVICE.searchScores = false;
  }
});

test("the people search's score of a person is the one it gave for the need at hand, never another need's", () => {
  APPSERVICE.searchScores = true;
  const mark = (score: number) => ({ added: [{ who: "id:pdl-z", id: "pdl-z", fit: { score, reason: "Invented" } }] }),
    /* kept in Moonshine, across needs: the last search that found them was another need's */
    kept = part({ id: "pdl-z", pdl: true, xf: 1, fit: { score: 91 } }),
    line = part({ id: "pdl-y", pdl: true, fit: { score: 64 } }),
    K = part({ P: [kept] }),
    X = shared.O01?.(K);
  try {
    Object.assign(data(K), { open: mark(35) });
    assert.equal(sc(K, kept), 35);
    Object.assign(data(K), { open: { added: [] } });
    assert.equal(sc(K, kept), null, "this need was given no score of them");
    assert.equal(sc(K, line), 64, "a line of a search has the answer of that search");
  } finally {
    APPSERVICE.searchScores = false;
    Object.assign(data(K), { open: X?.open });
  }
});

test("the short line of a search keeps what the people search said, so a reload still shows it", () => {
  const line = listLine(
    part({ id: "pdl-y", pdl: true, name: "Invented Person", fit: { score: 64, reason: "Invented", checks: [1] } })
  );
  assert.deepEqual(line.fit, { score: 64, reason: "Invented" });
  assert.equal(listLine(part({ id: "pdl-x", name: "Invented Person" })).fit, undefined);
});
