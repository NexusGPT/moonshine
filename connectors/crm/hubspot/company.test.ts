/* Making a company in HubSpot (company.ts), on an invented account that answers as HubSpot does: it looks first, by domain and
   then by name, and a sector HubSpot does not take is left out. No key, no network.
   Run: node --test connectors/crm/hubspot/company.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import contract from "../../../server/connectors/contracts/crm.ts";
import type { ConnectorError } from "../../../server/connectors/errors.ts";
import { createHubspot, type Own } from "./index.ts";

const KEY = "invented-pat-na1-0000-hubspot-test-key"; /* invented, key-shaped */
const COMPANIES = "/crm/objects/2026-09/companies";
type Company = { id: string; properties: { [name: string]: string } };
type Body = {
  properties?: { [name: string]: string };
  filterGroups?: { filters: { propertyName: string; value: string }[] }[];
};

function account(
  known: Company[] = [],
  { own, answers = {} }: { own?: Own; answers?: { [call: string]: number } } = {}
) {
  const all = [...known],
    asked: { path: string; body: Body }[] = [];
  const connector = createHubspot({
    key: KEY,
    own,
    fetch: async (url, init) => {
      const path = new URL(String(url)).pathname,
        body: Body = init.body ? JSON.parse(String(init.body)) : {};
      asked.push({ path, body });
      const answer = (status: number, out: object) => ({ status, json: async () => out });
      if (path === `${COMPANIES}/search`) {
        const [{ propertyName, value }] = body.filterGroups?.[0].filters ?? [];
        return answer(200, {
          results: all.filter(c => c.properties[propertyName]?.toLowerCase() === value.toLowerCase())
        });
      }
      const forced = answers.create;
      if (forced === 0) throw new TypeError("no answer");
      if (forced) return answer(forced, { category: "MISSING_SCOPES" });
      const properties = { ...body.properties };
      if (properties.industry && !/^[A-Z_]+$/.test(properties.industry))
        return answer(400, { category: "VALIDATION_ERROR" });
      if (properties.industry === "UNKNOWN_SECTOR") return answer(400, { category: "VALIDATION_ERROR" });
      const made = { id: String(700 + all.length), properties };
      all.push(made);
      return answer(201, made);
    }
  });
  return { connector, asked, made: () => all.slice(known.length).map(c => c.properties) };
}
const call = (c: ReturnType<typeof account>["connector"], input: object) => {
  assert.ok(c.createCompany);
  return c.createCompany(input);
};
const ACME = { name: "Invented Works", domain: "invented-works.example", sector: "Utilities" };

test("a company HubSpot does not hold is made with its name, domain and sector, and is in the contract's shape", async () => {
  const a = account();
  const out = await call(a.connector, ACME);
  assert.deepEqual(contract.functions.createCompany.output.parse(out), {
    crmId: "700",
    created: true,
    sectorWritten: true
  });
  assert.deepEqual(a.made(), [{ name: "Invented Works", domain: "invented-works.example", industry: "UTILITIES" }]);
});

test("a company with the same domain, or else the same name, is answered and nothing is made", async () => {
  const held = [{ id: "12", properties: { name: "Other name", domain: "invented-works.example" } }];
  assert.deepEqual(await call(account(held).connector, ACME), { crmId: "12", created: false });
  const named = account([{ id: "13", properties: { name: "invented works" } }]);
  assert.deepEqual(await call(named.connector, ACME), { crmId: "13", created: false });
  assert.deepEqual(named.made(), []);
});

test("a sector HubSpot does not take is left out, and the company is still made once", async () => {
  const a = account();
  assert.deepEqual(await call(a.connector, { ...ACME, sector: "Unknown sector" }), {
    crmId: "700",
    created: true,
    sectorWritten: false
  });
  assert.equal(a.made().length, 1);
});

test("a key without the permission names it, and no answer is not read as nothing made", async () => {
  await assert.rejects(call(account([], { answers: { create: 403 } }).connector, ACME), (e: ConnectorError) => {
    assert.deepEqual([e.code, e.missing], ["refused", ["crm.objects.companies.write"]]);
    return true;
  });
  await assert.rejects(call(account([], { answers: { create: 0 } }).connector, ACME), (e: ConnectorError) => {
    assert.deepEqual([e.code, e.notSent], ["unavailable", undefined]);
    return true;
  });
});

test("a property of the agency's own for the sector takes the words as they are", async () => {
  const a = account([], { own: { client_sector: "our_sector" } });
  await call(a.connector, { name: "Invented Works", sector: "High voltage" });
  assert.deepEqual(a.made(), [{ name: "Invented Works", our_sector: "High voltage" }]);
});
