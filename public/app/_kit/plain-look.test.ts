/* The words of the screens. Run: node --test public/app/_kit/plain-look.test.ts */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const files = readdirSync(APP, { recursive: true, encoding: "utf8" })
  .filter(f => /\.(css|ts|tsx|js)$/.test(f) && !f.includes(".test."))
  .map(f => ({ f, text: readFileSync(path.join(APP, f), "utf8") }));
/* "copy" for the CRM, "import" for a file. The invented accounts of the Team page and the calls of a need are something else's, so
   this is a list of what the screens used to say, not a rule on the word */
const OLD_WORDS = [
  "Synced",
  "Sync now",
  "Syncing with",
  "sync did not start",
  "Importing from the CRM",
  "The import starts",
  "CRM import",
  "first import",
  "import from the CRM",
  "No CRM copy yet"
];
test("the copy of the CRM has one name on every screen", () => {
  for (const { f, text } of files)
    for (const words of OLD_WORDS)
      assert.doesNotMatch(text, new RegExp(`(?<![A-Za-z])${words}(?![A-Za-z])`), `${f}: "${words}"`);
});
