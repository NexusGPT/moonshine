/* How many people the search of a new need finds: the CRM is counted in the app's copy of it, and a count nobody gave is none, never 0.
   Invented data only. Run: node --test public/app/ui/newneed/counts.test.ts */
import assert from "node:assert/strict";
import { mock, test } from "node:test";

const plain = { addEventListener() {}, body: { dataset: {} } };
for (const [name, value] of Object.entries({ window: plain, document: plain, location: { search: "?nostore=1" } }))
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
const { N, countCrm, crmSaid } = await import("./counts.ts");

test("the CRM is counted in the app's copy of it, by the words of the search", async t => {
  const asked: [string, string][] = [];
  const answer = { available: true, total: 4, people: [] };
  const fetched = mock.method(globalThis, "fetch", async (url: string, init: { body: string }) => {
    asked.push([url, init.body]);
    return Response.json(answer);
  });
  t.after(() => fetched.mock.restore());
  assert.equal(await countCrm("business analyst"), 4);
  assert.deepEqual(asked, [
    ["/api/v3/copy/people", JSON.stringify({ kind: "candidate", q: "business analyst", limit: 0 })]
  ]);
});

test("a count nobody gave is not known, and never 0", async t => {
  assert.equal(N.crm, null, "nothing was counted yet, as after a reload");
  assert.equal(await countCrm(""), null, "a search with no words");
  let answer: object = { available: false, empty: true };
  const fetched = mock.method(globalThis, "fetch", async () => Response.json(answer));
  t.after(() => fetched.mock.restore());
  assert.equal(await countCrm("analyst"), null, "nothing copied yet");
  answer = { available: true, total: 0, people: [] };
  assert.equal(await countCrm("analyst"), 0, "nobody has these words");
});

test("the CRM's people are said to be found only by a search that asked the CRM", () => {
  assert.equal(crmSaid(4, "crm"), "4 people found in the CRM.");
  assert.equal(crmSaid(4, "people"), "4 people in the CRM have these words too. This search did not ask the CRM.");
  assert.equal(crmSaid(1, "people"), "1 person in the CRM has these words too. This search did not ask the CRM.");
  assert.equal(crmSaid(0, "people"), "Nobody in the CRM has these words.");
  assert.equal(crmSaid(null, "people"), "The CRM was not counted for this search.");
});
