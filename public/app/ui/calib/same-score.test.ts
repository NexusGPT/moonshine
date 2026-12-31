/* One person has one score: the calibration's match is the score of the lists, the panel, the person page and the need, also where a
   profile states nothing on a criterion; a must-have nobody can know of is neither met nor missed. The sample's invented people only.
   Run: node --test public/app/ui/calib/same-score.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { openPage } from "../tests/open-page.ts";

/* with no store the page holds the sample: its invented people, read already */
await openPage({}, "?nostore=1");
const { APP: K } = await import("../../_kit/app.ts"),
  { shared } = await import("../shared.ts"),
  { O01NEEDPPL } = await import("../screen-need.ts"),
  { readOne } = await import("../criteria/state.ts"),
  { score } = await import("./engine.ts");

const X = shared.O01?.(K);
if (!X?.open) throw new Error("the sample has no open need");
const m = X.model,
  people = O01NEEDPPL.of(X.open).people.slice(0, 10),
  [scored] = m.scored,
  [must] = m.musts;
/* the profile of the first one says nothing on a scored criterion and on a must-have */
for (const e of people[0].evaluation ?? [])
  if (e.criterion === scored.id || e.criterion === must.id)
    Object.assign(e, { status: "not_stated", level: undefined });
m.apply();

test("ten people of the sample: the calibration's match is their score", () => {
  assert.equal(people.length, 10);
  assert.equal(m.read(people[0], scored).status, "not_stated", "the case is planted");
  const weights = Object.fromEntries(m.scored.map(c => [c.id, m.S.w[c.id]]));
  for (const p of people) assert.equal(Math.round(score(readOne(K, m, p), weights)), m.score(p), p.name);
});

test("a must-have the profile does not state is neither met nor missed", () => {
  const one = readOne(K, m, people[0]);
  assert.equal(one.musts?.[must.id], undefined);
  assert.equal(one.silent?.[scored.id], "silent");
});

test("with no criterion that counts, nobody has a score: a dash that says why, never 0", async () => {
  const { msAll } = await import("../people/members.ts");
  for (const c of m.scored) m.S.w[c.id] = 0;
  m.apply();
  for (const p of people) {
    assert.equal(X.scoreOf(p), null, p.name);
    assert.match(X.ringOf(p, 34), /No criterion counts in the score/);
    assert.equal(msAll(K, p).find(x => x.n === X.open?.i)?.sc ?? null, null, p.name);
  }
});
