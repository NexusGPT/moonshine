/* The sample CRM's createCompany (index.ts): made once, listed with the sample's clients, and kept in app_state so it stays
   across restarts. Run: node --test connectors/crm/sample/company.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createSample, type SampleDb } from "./index.ts";

/* the two statements the connector runs on app_state, in memory */
function memory(): SampleDb & { rows: Map<string, string> } {
  const rows = new Map<string, string>();
  return {
    rows,
    query: async (sql: string, params: unknown[] = []) => {
      if (/^insert into app_state/.test(sql)) {
        const key = String(params[0]);
        if (rows.has(key)) return { rows: [] };
        rows.set(key, String(params[1]));
        return { rows: [{ id: key, name: "" }] };
      }
      return { rows: [...rows].map(([id, v]) => ({ id, name: "", value: JSON.parse(v) })) };
    }
  };
}
const ACME = { name: "Invented Works", domain: "invented-works.example", sector: "Utilities" };
const names = async (c: ReturnType<typeof createSample>) => (await c.listClients({})).items.map(x => x.name);

test("a company is made once, is listed with the clients, and is there after a restart", async () => {
  const db = memory(),
    first = createSample({ db });
  const made = await first.createCompany(ACME);
  assert.equal(made.created, true);
  assert.deepEqual(await first.createCompany(ACME), { crmId: made.crmId, created: false });
  assert.deepEqual(await first.createCompany({ name: "invented works" }), { crmId: made.crmId, created: false });
  assert.equal(db.rows.size, 1);
  assert.ok((await names(createSample({ db }))).includes("Invented Works"));
});

test("a client the sample already holds is answered, and nothing is kept", async () => {
  const db = memory(),
    c = createSample({ db }),
    [held] = (await c.listClients({})).items;
  assert.deepEqual(await c.createCompany({ name: held.name.toUpperCase() }), { crmId: held.id, created: false });
  assert.equal(db.rows.size, 0);
});

test("with no database it is kept while the server runs", async () => {
  const c = createSample();
  await c.createCompany(ACME);
  assert.ok((await names(c)).includes("Invented Works"));
});
