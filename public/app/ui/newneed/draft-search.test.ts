/* The search of a new need after its window was saved. Invented words only. Run: node --test public/app/ui/newneed/draft-search.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";

const plain = { addEventListener() {}, body: { dataset: {} } };
for (const [name, value] of Object.entries({ window: plain, document: plain, location: { search: "?nostore=1" } }))
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
const { draftFields, draftValue } = await import("./draft-search.ts"),
  { readSearchForm } = await import("./search.ts"),
  { S } = await import("./state.ts");

const group = (concept: string, offered: boolean) => ({ concept, en: [concept], fr: [], nl: [], from: "", offered });

test("a group of keywords the window holds as optional stays optional, on opening and for the run", () => {
  S.srch = readSearchForm({ keywords: [group("Crane", false), group("Rigging", true)] });
  const opened = draftValue();
  assert.deepEqual(opened.fields.key?.more, [{ label: "Rigging", words: ["Rigging"] }]);
  S.sfields = opened.fields;
  assert.deepEqual(draftFields().key?.more, [{ label: "Rigging", words: ["Rigging"] }]);
});

test("an optional group taken out in the window does not come back from the text", () => {
  S.sfields = { key: { inc: ["Crane"], exc: [], range: null, groups: [["Crane"]] } };
  assert.equal(draftFields().key?.more, undefined);
});
