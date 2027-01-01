/* The direct way to BoondManager (direct.ts), against a stand-in fetch. Keys, ids and replies are invented; no call leaves this machine.
   Run: node --test connectors/crm/boond/lib/tests/direct.test.ts */
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { test } from "node:test";
import { codeOf } from "../../../../../server/connectors/errors.ts";
import { directExecute, MONTH_WAIT } from "../direct.ts";

const KEYS = { clientToken: "ct-invented-1", userToken: "ut-invented-1", clientKey: "ck-invented-1" };
type Reply = { status?: number; body?: unknown; headers?: { [name: string]: string } };

/** BoondManager, answering each call with this reply. */
function boond(reply: Reply | "silent" | "not JSON" = {}) {
  const asked: { url: URL; init: RequestInit }[] = [];
  const run = directExecute({
    ...KEYS,
    fetch: async (url, init) => {
      asked.push({ url: new URL(url), init });
      if (reply === "silent") throw new TypeError("invented: no route to ct-invented-1");
      if (reply === "not JSON") return new Response("<html>invented maintenance page</html>", { status: 200 });
      const { status = 200, body = { data: [] }, headers } = reply;
      return new Response(JSON.stringify(body), { status, headers });
    }
  });
  return { run, asked };
}
const refusal = (status: number, code?: string | number, headers?: Reply["headers"]): Reply => ({
  status,
  headers,
  body: { errors: [{ ...(code === undefined ? {} : { code }), detail: "invented words about Ysolde Vantreck" }] }
});
const failure = async (answer: Promise<unknown>) =>
  answer.then(
    () => assert.fail("it answered"),
    e => e
  );
const headerOf = (init: RequestInit, name: string) => new Headers(init.headers).get(name);

test("each call is signed with the client key, and holds the two tokens and nothing else", async () => {
  const { run, asked } = boond();
  await run("searchCompanies", { page: 1 });
  const token = headerOf(asked[0].init, "X-Jwt-Client-Boondmanager") ?? "";
  const [head, claims, signature, ...rest] = token.split(".");
  const read = (part: string) => JSON.parse(Buffer.from(part, "base64url").toString());
  assert.deepEqual(rest, []);
  assert.deepEqual(read(head), { alg: "HS256", typ: "JWT" });
  assert.deepEqual(read(claims), { userToken: KEYS.userToken, clientToken: KEYS.clientToken });
  assert.equal(signature, createHmac("sha256", KEYS.clientKey).update(`${head}.${claims}`).digest("base64url"));
  assert.equal(headerOf(asked[0].init, "authorization"), null);
  assert.equal(asked[0].init.redirect, "error", "a redirect would carry the token to another address");
});

test("each action has its address, and its answer is the body as BoondManager gives it", async () => {
  const at: [string, { [name: string]: unknown }, string, string][] = [
    [
      "searchCandidates",
      { page: 2, maxResults: 500, sort: "creationDate" },
      "GET",
      "/api/candidates?page=2&maxResults=500&sort=creationDate"
    ],
    ["searchResources", { page: 1 }, "GET", "/api/resources?page=1"],
    ["searchCompanies", { page: 1 }, "GET", "/api/companies?page=1"],
    ["searchOpportunities", { page: 1, opportunityStates: 5 }, "GET", "/api/opportunities?page=1&opportunityStates=5"],
    ["getCandidateInformation", { id: "8" }, "GET", "/api/candidates/8/information"],
    ["getCandidateTechnicalData", { id: "8" }, "GET", "/api/candidates/8/technical-data"],
    ["getCandidateActions", { id: "8" }, "GET", "/api/candidates/8/actions"],
    ["getResourceInformation", { id: "7" }, "GET", "/api/resources/7/information"],
    ["getResourceTechnicalData", { id: "7" }, "GET", "/api/resources/7/technical-data"],
    ["getResourceActions", { id: "7" }, "GET", "/api/resources/7/actions"],
    ["getOpportunityInformation", { id: "5" }, "GET", "/api/opportunities/5/information"],
    ["getApplicationDictionary", {}, "GET", "/api/application/dictionary"],
    ["getApplicationCurrentUser", {}, "GET", "/api/application/current-user"],
    ["createCandidate", { data: { type: "candidate" } }, "POST", "/api/candidates"]
  ];
  for (const [action, input, method, address] of at) {
    const body = { data: { id: "1" }, meta: { totals: { rows: 1 } } };
    const { run, asked } = boond({ body });
    assert.deepEqual(await run(action, input), body, action);
    assert.equal(asked.length, 1, action);
    assert.equal(asked[0].init.method, method, action);
    assert.equal(asked[0].url.origin, "https://ui.boondmanager.com", action);
    assert.equal(asked[0].url.pathname + asked[0].url.search, address, action);
    assert.equal(asked[0].init.body ?? null, method === "POST" ? JSON.stringify(input) : null, action);
  }
});

test("any other action is refused before a call, and an id is never a path", async () => {
  const { run, asked } = boond();
  for (const action of ["updateCandidate", "deleteCandidate", "sendEmail", "toString"])
    assert.equal(codeOf(await failure(run(action, { id: "8" }))), "refused", action);
  assert.equal(asked.length, 0);
  await run("getCandidateInformation", { id: "../8?x=1" });
  assert.equal(asked[0].url.pathname, "/api/candidates/..%2F8%3Fx%3D1/information");
});

test("each refusal of BoondManager has its error word, with what it says beside it", async () => {
  const cases: [Reply | "silent" | "not JSON", string, object][] = [
    [refusal(422, "1001"), "refused", { mark: "keys" }],
    [refusal(422, 1001), "refused", { mark: "keys" }],
    [refusal(401), "refused", { mark: "keys" }],
    [refusal(403), "refused", { missing: ["Companies"] }],
    [refusal(501), "refused", { missing: ["Companies"] }],
    [refusal(422, "1216"), "rate-limited", { retryAfter: MONTH_WAIT, mark: "quota" }],
    [refusal(429, undefined, { "retry-after": "42" }), "rate-limited", { retryAfter: 42 }],
    [refusal(429), "rate-limited", {}],
    [refusal(404), "not-found", {}],
    [refusal(422, "1003"), "not-found", {}],
    [refusal(422, "1002"), "invalid", {}],
    [refusal(422), "invalid", {}],
    [refusal(423), "unavailable", {}],
    [refusal(500), "unavailable", {}],
    [refusal(503), "unavailable", {}],
    ["silent", "unavailable", {}],
    ["not JSON", "unavailable", {}]
  ];
  const logged: string[] = [];
  const { error } = console;
  console.error = (...words: unknown[]) => logged.push(words.join(" "));
  try {
    for (const [reply, code, facts] of cases) {
      const e = await failure(boond(reply).run("searchCompanies", { page: 1 }));
      const { missing, retryAfter, mark } = e;
      const said = Object.fromEntries(Object.entries({ missing, retryAfter, mark }).filter(([, v]) => v !== undefined));
      assert.deepEqual([codeOf(e), said], [code, facts], JSON.stringify(reply));
      logged.push(String(e.message));
    }
  } finally {
    console.error = error;
  }
  assert.equal(MONTH_WAIT, 43200);
  for (const secret of [...Object.values(KEYS), "Ysolde"])
    assert.ok(!logged.join("\n").includes(secret), `no word holds ${secret}`);
});
