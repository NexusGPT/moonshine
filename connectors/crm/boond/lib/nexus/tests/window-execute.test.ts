/* The Nexus way of a connection made in the window (window-execute.ts), on a stand-in of the tool's call. Keys and ids are invented.
   Run: node --test connectors/crm/boond/lib/nexus/tests/window-execute.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { ConnectorError } from "../../../../../../server/connectors/errors.ts";
import { MONTH_WAIT } from "../../direct.ts";
import { nexusExecute } from "../window-execute.ts";

const IDS = { toolId: "tool-invented-7", credentialId: "cred-invented-9", key: "invented-typed-key-1111" };
type Env = { [name: string]: string | undefined };

/** The way, with what its tool was asked and the environment it was asked with. `fault` is thrown in place of an answer. */
function nexus(env: Env = {}, fault?: object, address: string | null = "https://nexus.example.test") {
  const asked: { given: object | undefined; env: Env | undefined }[] = [];
  const run = nexusExecute({
    ...IDS,
    address,
    env,
    run: async (given, _options, used) => {
      asked.push({ given, env: used });
      if (fault) throw Object.assign(new Error("invented words that may name a person"), fault);
      return { data: [] };
    }
  });
  return { run, asked };
}

test("the tool is asked with the ids and the key of the window, whatever the server holds", async () => {
  const { run, asked } = nexus({ CRM_RELAY_API_KEY: "invented-server-key", CRM_RELAY_KEY_FILE: "/invented/key" });
  assert.deepEqual(await run("searchCompanies", { page: 1 }), { data: [] });
  assert.deepEqual(asked[0].given, {
    toolId: IDS.toolId,
    credentialId: IDS.credentialId,
    action: "searchCompanies",
    input: { page: 1 }
  });
  assert.equal(asked[0].env?.CRM_RELAY_API_KEY, IDS.key);
  assert.equal(asked[0].env?.CRM_RELAY_KEY_FILE, undefined, "the server's key file is not read");
});

test("the address is the one typed, else the server's; it is asked at its root", async () => {
  const at = async (address: string | null, env: Env) => {
    const { run, asked } = nexus(env, undefined, address);
    await run("searchCompanies", {});
    return asked[0].env?.CRM_RELAY_BASE_URL;
  };
  const [a, b, typed] = ["https://a.example.test", "https://b.example.test", "https://typed.example.test"];
  assert.equal(await at(typed, { CRM_RELAY_BASE_URL: a }), typed);
  assert.equal(await at(`${typed}/api/public/v1/`, {}), typed);
  assert.equal(await at(null, { NEXUS_BASE_URL: b }), b);
  assert.equal(await at(null, { CRM_RELAY_BASE_URL: a, NEXUS_BASE_URL: b }), a);
});

test("with no address, or one that is not https, nothing is asked: the key would go nowhere, or in the clear", async () => {
  for (const address of [null, "http://typed.example.test", "typed.example.test", "ftp://typed.example.test"]) {
    const { run, asked } = nexus({}, undefined, address);
    const e = await run("searchCompanies", {}).then(
      () => assert.fail("it answered"),
      err => err
    );
    assert.deepEqual([e.code, e.mark, asked.length], ["refused", "address", 0], String(address));
  }
});

test("a wrong key, a wrong tool, wrong keys kept in Nexus, a missing right and a full month are told apart", async () => {
  const cases: [string, object, string, object][] = [
    ["searchCompanies", { nexusStatus: 401 }, "refused", { mark: "nexus-key" }],
    ["searchCompanies", { nexusStatus: 403 }, "refused", { mark: "nexus-key" }],
    ["searchCompanies", { nexusStatus: 404 }, "refused", { mark: "tool" }],
    ["searchCompanies", { nexusStatus: 400 }, "refused", { mark: "nexus-ids" }],
    ["searchCompanies", { toolStatus: 401, nexusStatus: 404 }, "refused", { mark: "credential" }],
    ["searchCompanies", { toolStatus: 403 }, "refused", { missing: ["Companies"] }],
    ["getApplicationDictionary", { toolStatus: 403 }, "refused", {}],
    ["searchCompanies", { toolStatus: 404 }, "not-found", {}],
    ["searchCompanies", { toolStatus: 429 }, "rate-limited", {}],
    ["searchCompanies", { toolStatus: 422 }, "rate-limited", { retryAfter: MONTH_WAIT, mark: "quota-or-keys" }],
    ["createCandidate", { toolStatus: 422 }, "invalid", {}],
    ["searchCompanies", { toolStatus: 500 }, "unavailable", {}],
    ["searchCompanies", { nexusStatus: 502 }, "unavailable", {}],
    ["searchCompanies", { nexusStatus: 429 }, "rate-limited", {}],
    ["searchCompanies", { nexusStatus: 408 }, "unavailable", {}],
    ["searchCompanies", { code: "unavailable", nexusStatus: null }, "unavailable", {}]
  ];
  for (const [action, fault, code, facts] of cases) {
    const e = await nexus({}, fault)
      .run(action, {})
      .then(
        () => assert.fail("it answered"),
        err => err
      );
    assert.ok(e instanceof ConnectorError, JSON.stringify(fault));
    const { missing, retryAfter, mark } = e;
    const said = Object.fromEntries(Object.entries({ missing, retryAfter, mark }).filter(([, v]) => v !== undefined));
    assert.deepEqual([e.code, said], [code, facts], `${action} ${JSON.stringify(fault)}`);
    assert.doesNotMatch(e.message, /invented/, "the words of Nexus are not passed on");
    if (action === "createCandidate") assert.equal(e.message, "BoondManager did not take the record");
  }
});
