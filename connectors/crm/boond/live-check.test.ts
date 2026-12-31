/* The check a person runs with a real key (live-check/shapes.ts): the key at hand belongs to an agency, so it reads five answers at most,
   changes nothing, and prints no value. BoondManager is a stand-in that answers recorded, invented replies.
   Run: node --test connectors/crm/boond/live-check.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { recordedExecute } from "./lib/connector/recorded.ts";
import type { Fetch } from "./lib/direct.ts";
import { type Instead, recordedFetch } from "./lib/tests/stand-ins.ts";
import { checkShapes, readsOnly } from "./live-check/shapes.ts";

const KEYS = ["ct-invented-1", "ut-invented-1", "ck-invented-1"];
const env = { MOONSHINE_KEY_CRM_BOOND: ["direct", ...KEYS].join("|") };
async function run(instead?: Instead) {
  const { fetch, asked } = recordedFetch({ instead });
  const said: string[] = [];
  const { ran } = await checkShapes({ env, fetch, say: line => said.push(line) });
  return { ran, asked, said, words: said.join("\n") };
}

test("without a direct key it calls nothing and says so", async () => {
  for (const key of [undefined, "", "plain-nexus-key", "nexus||tool|cred|key", "direct|cut"]) {
    const { fetch, asked } = recordedFetch();
    const said: string[] = [];
    const answer = await checkShapes({ env: { MOONSHINE_KEY_CRM_BOOND: key }, fetch, say: l => said.push(l) });
    assert.deepEqual([answer.ran, asked.length], [false, 0], String(key));
    assert.match(said.join(), /nothing was called/);
  }
});

test("five reads, one record of each list, and an answer to each question the reference leaves open", async () => {
  const { ran, asked, words } = await run();
  assert.equal(ran, true);
  assert.deepEqual(
    asked.map(a => a.action),
    [
      "getApplicationCurrentUser",
      "getApplicationDictionary",
      "searchCandidates",
      "searchOpportunities",
      "searchCandidates"
    ]
  );
  assert.ok(asked.filter(a => a.action.startsWith("search")).every(a => Number(a.input.maxResults) <= 5));
  assert.match(words, /the user: read; its agency has a name: yes/);
  assert.match(words, /opportunity states: 4, active: 2/);
  assert.match(words, /a candidate state says "do not contact": yes/);
  assert.match(words, /a candidate holds title: yes, email1: yes, socialNetworks: no/);
  assert.match(words, /a search by e-mail finds the exact address: yes; rows: 1/);
  assert.match(words, /calls made: 5/);
});

test("nothing it prints is a value of an answer, nor a part of the key", async () => {
  const { words } = await run();
  const values = new Set<string>(KEYS);
  const collect = (value: unknown) => {
    if (typeof value === "string") values.add(value);
    else if (value && typeof value === "object") for (const v of Object.values(value)) collect(v);
  };
  for (const action of ["getApplicationCurrentUser", "searchCandidates", "searchOpportunities"])
    collect(await recordedExecute(action, {}));
  const states = Object(await recordedExecute("getApplicationDictionary", {})).data.setting.state;
  for (const state of [...states.opportunity, ...states.candidate]) values.add(state.value);
  /* a word of its own sentences, and what a state is looked for by */
  for (const own of ["", "candidate", "opportunity", "resource", "company", "agency", "Do not contact", "Open"])
    values.delete(own);
  assert.ok(values.size > 30);
  const told = new Set(words.split(/[^\p{L}\p{N}@.+:/-]+/u));
  for (const value of values) {
    if (/^\d$/.test(value)) continue; /* a figure of one sign is in a count too */
    assert.ok(!/\W/.test(value) || !words.includes(value), value);
    assert.ok(!told.has(value), value);
  }
});

test("a refused key ends it at once: each call is one of the agency's month", async () => {
  const { asked, words } = await run(() => [422, { errors: [{ code: "1001", detail: "invented words" }] }]);
  assert.equal(asked.length, 1);
  assert.match(words, /the user: refused, keys/);
  assert.doesNotMatch(words, /invented/);
});

test("a call that would change something, and a sixth one, are stopped before they leave", async () => {
  let left = 0;
  const passed: Fetch = async () => {
    left += 1;
    return Response.json({});
  };
  const guarded = readsOnly(passed);
  await assert.rejects(guarded("https://ui.boondmanager.com/api/candidates", { method: "POST" }), /only reads/);
  for (let i = 0; i < 5; i++) await guarded("https://ui.boondmanager.com/api/candidates", { method: "GET" });
  await assert.rejects(guarded("https://ui.boondmanager.com/api/candidates", { method: "GET" }), /five calls/);
  assert.equal(left, 5);
});

test("an answer of another shape is said, never passed over", async () => {
  const { words } = await run(action =>
    action === "getApplicationDictionary" ? [200, { data: { setting: { state: { opportunity: [] } } } }] : null
  );
  assert.match(words, /the check stopped: an answer does not have the shape the connector reads/);
  assert.match(words, /calls made: 2/);
});

test("a candidate with no e-mail leaves the last question unasked, and a page size that is not taken is told", async () => {
  const { asked, words } = await run(action =>
    action === "searchCandidates"
      ? [
          200,
          {
            meta: { totals: { rows: 2000 } },
            data: [
              { id: "1", attributes: {} },
              { id: "2", attributes: {} }
            ]
          }
        ]
      : null
  );
  assert.equal(asked.length, 4);
  assert.match(words, /a search by e-mail: not asked/);
  assert.match(words, /one row was asked and given: no/);
  assert.match(words, /pages of 500 a copy of the candidates asks: 4/);
});
