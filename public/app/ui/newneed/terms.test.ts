/* What a client says of the mission itself (its contract, its length, the days on site) stays with the need. Invented terms.
   Run: node --test public/app/ui/newneed/terms.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";

const plain = { addEventListener() {}, body: { dataset: {} } };
for (const [name, value] of Object.entries({
  window: plain,
  document: plain,
  location: { search: "?nostore=1" },
  fetch: async () => Response.json({})
}))
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
const { S, putText, quietly } = await import("./state.ts"),
  { takeReading } = await import("./read.ts"),
  { brief } = await import("./create.ts");

test("the terms the AI read are kept on the need; those of a sample answer or of another text are not", () => {
  const terms = ["Freelance preferred", "On site 2 days a week, Thursday fixed"],
    kept = () => {
      const n = Object.create(null);
      brief(Object.assign(Object.create(null), { real: false, crm: [], needs: [] }), n);
      return n.terms;
    };
  quietly(() => takeReading({ terms, criteria: [] }, true));
  assert.deepEqual([S.terms, kept()], [terms, terms]);
  quietly(() => takeReading({ terms, criteria: [], sample: true }, true));
  assert.deepEqual([S.terms, kept()], [[], undefined]);
  quietly(() => takeReading({ terms, criteria: [] }, true));
  putText("We need another person.");
  assert.deepEqual(S.terms, []);
});
