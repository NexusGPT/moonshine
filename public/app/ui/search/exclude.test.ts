/* "no", "not", "without", "except" lead to the excluded side; "also" and "and" join places. Invented data only.
   Run: node --test public/app/ui/search/exclude.test.ts */

import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyPage } from "../../../../scripts/lib/load-tsx.ts";
import { start as startWords } from "../words.ts";

emptyPage();
startWords();
/* the few parts of the app a reading needs */
const part = v => v;
window.O01LISTS = part({ loc: { values: [{ v: "Ghent, Belgium" }, { v: "Luxembourg" }] } });
const { readSentence } = await import("../searches/read-sentence.ts");
const X = part({ groups: [], needs: [] });

const read = (s: string) => Object.fromEntries(readSentence(X, s).map(c => [c.id, { inc: c.inc, exc: c.exc ?? [] }]));

test("two places joined by and, with also before them, are both places and no title", () => {
  const r = read("also Ghent and Luxembourg, no freelancers");
  assert.deepEqual(r.loc?.inc, ["Ghent", "Luxembourg"]);
  assert.equal(r.titles, undefined);
  assert.deepEqual(r.key, { inc: [], exc: ["freelancers"] });
});

for (const [said, left] of [
  ["Data engineers, not recruiters", "recruiters"],
  ["Data engineers without a security clearance", "security clearance"],
  ["Data engineers, except interns", "interns"]
])
  test(`"${said}" leaves out ${left}`, () => {
    const r = read(said);
    assert.deepEqual(r.titles?.inc, ["Data engineer"]);
    assert.deepEqual(r.key, { inc: [], exc: [left] });
  });
