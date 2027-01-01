/* The words that only ask ("looking for", "I need", "a", in English, French and Dutch) are never a title or a keyword. Invented data only.
   Run: node --test public/app/ui/search/asking.test.ts */

import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyPage } from "../../../../scripts/lib/load-tsx.ts";
import { start as startWords } from "../words.ts";

emptyPage();
startWords();
const { readSentence } = await import("../searches/read-sentence.ts");
/* the few parts of the app a reading needs */
const part = v => v;
const X = part({ groups: [], needs: [] });

const read = (s: string) => {
  const by = Object.fromEntries(readSentence(X, s).map(c => [c.id, c.inc]));
  return { titles: by.titles ?? [], key: by.key ?? [] };
};

const CASES: [string, string][] = [
  ["Looking for an FDE", "FDE"],
  ["We are looking for a data engineer", "data engineer"],
  ["Find me a project manager", "project manager"],
  ["I need an accountant", "accountant"],
  ["We want the site manager", "site manager"],
  ["Je cherche un comptable", "comptable"],
  ["Nous recherchons une infirmière", "infirmière"],
  ["J'ai besoin d'un chef de projet", "chef de projet"],
  ["Ik zoek een boekhouder", "boekhouder"],
  ["Wij zijn op zoek naar een verpleegkundige", "verpleegkundige"]
];

for (const [said, title] of CASES)
  test(`"${said}" asks for ${title}`, () => {
    assert.deepEqual(read(said), { titles: [title], key: [] });
  });

test("a job that begins with such a word keeps it", () => {
  assert.deepEqual(read("Search engineers").titles, ["Search engineer"]);
});
