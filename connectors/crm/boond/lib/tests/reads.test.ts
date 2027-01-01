/* The readers of the CRM contract (connector/reads.ts) on invented rows: whole pages, an order that holds during a copy, the states of
   the agency, and the marks the copy needs. Run: node --test connectors/crm/boond/lib/tests/reads.test.ts */
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import contract from "../../../../../server/connectors/contracts/crm.ts";
import { codeOf, ConnectorError } from "../../../../../server/connectors/errors.ts";
import { callCrm } from "../call.ts";
import { recordedExecute } from "../connector/recorded.ts";
import {
  COPY_ROWS,
  type Deps,
  getNeed,
  getPerson,
  listClients,
  listNeeds,
  listPeople,
  personIdOf
} from "../connector/reads.ts";
import type { Run } from "../direct.ts";
import { type Codes, SERVER_CODES } from "../states.ts";
import { detailCache } from "../v3/cache.ts";
import type { Asked } from "./stand-ins.ts";

const F = contract.functions;
const NOW = () => new Date("2026-12-10T12:00:00Z");
beforeEach(() => {
  detailCache.person.clear();
  detailCache.need.clear();
});

/** The readers over `run`, with what it was asked. */
function over(run: Run, codes: Codes = SERVER_CODES) {
  const asked: Asked[] = [];
  const deps: Deps = {
    execute: async (action, input) => {
      asked.push({ action, input });
      return run(action, input);
    },
    now: NOW,
    codes: async () => codes
  };
  return { deps, asked };
}
const row = (id: number, attributes: object) => ({
  id: String(id),
  type: "candidate",
  attributes: { firstName: "Ysolde", lastName: `Vantreck${id}`, ...attributes }
});
/** A list of `total` rows as BoondManager would answer it, or `given` rows of it. */
const listed =
  (total: number, attributes: object = {}, given?: number): Run =>
  async (_action, input) => {
    const size = Number(input.maxResults),
      from = (Number(input.page) - 1) * size,
      n = given ?? Math.max(0, Math.min(size, total - from));
    return {
      meta: { totals: { rows: total } },
      data: Array.from({ length: n }, (_, i) =>
        row(from + i + 1, { title: "Invented need", name: `Invented ${from + i + 1}`, ...attributes })
      ),
      included: []
    };
  };
const codeIn = (answer: Promise<unknown>) =>
  answer.then(
    () => "answered",
    e => codeOf(e)
  );

test("an error of the contract goes through callCrm as it is; any other reads as before", async () => {
  const wait = Object.assign(new ConnectorError("rate-limited"), { retryAfter: 42 });
  const throws = (e: unknown) => ({
    execute: async () => {
      throw e;
    }
  });
  await assert.rejects(callCrm(throws(wait), "searchCompanies", {}), e => e === wait);
  assert.equal(await codeIn(callCrm(throws({ code: "refused" }), "searchCompanies", {})), "unavailable");
  assert.equal(await codeIn(callCrm(throws({ code: "not-found" }), "getCandidate", {})), "not-found");
});

test("each list is asked in pages of 500, in an order that does not move while a copy runs", async () => {
  assert.equal(COPY_ROWS, 500);
  const { deps, asked } = over(recordedExecute);
  await listPeople(deps, {});
  await listClients(deps, {});
  await listNeeds(deps, { state: "open" });
  const page = { page: 1, maxResults: 500 };
  const oldest = { sort: "creationDate", order: "asc" };
  assert.deepEqual(asked, [
    { action: "searchCandidates", input: { ...oldest, ...page } },
    { action: "searchCompanies", input: { sort: "name", order: "asc", ...page } },
    { action: "searchOpportunities", input: { ...oldest, ...page, opportunityStates: 0 } },
    { action: "searchOpportunities", input: { ...oldest, ...page, opportunityStates: 5 } }
  ]);
});

test("a line of the people holds the e-mail and the mark, each only when BoondManager has it", async () => {
  const { items } = await listPeople(over(recordedExecute).deps, {});
  assert.ok(F.listPeople.output.safeParse({ items, next: null }).success);
  const [ysolde, , saskia] = items;
  assert.equal(ysolde.email, "ysolde.vantreck@example.test");
  assert.equal(ysolde.doNotContact, false);
  assert.equal(saskia.email, null);
  assert.ok(items.every(p => p.history.length === 0));
});

test("the LinkedIn address: the one that is there, null when there is none, left out when it is not said", async () => {
  const url = "https://www.linkedin.com/in/inv-ysolde";
  const one = async (attributes: object) => (await listPeople(over(listed(1, attributes)).deps, {})).items[0];
  assert.equal((await one({ socialNetworks: [{ network: "linkedin", url }] })).linkedin, url);
  assert.equal((await one({ socialNetworks: [{ network: "x", url: "https://x.example.test/a" }] })).linkedin, null);
  assert.equal((await one({ socialNetworks: [] })).linkedin, null);
  assert.ok(!Object.hasOwn(await one({}), "linkedin"));
});

test("do not contact follows the agency's own state, and is left out when nobody can know", async () => {
  const mark = async (attributes: object, doNotContact: Codes["doNotContact"]) => {
    const { deps } = over(listed(1, attributes), { ...SERVER_CODES, doNotContact });
    return (await listPeople(deps, {})).items[0].doNotContact;
  };
  assert.equal(await mark({ state: 9 }, [9]), true);
  assert.equal(await mark({ state: 5 }, [9]), false);
  assert.equal(await mark({ state: 5 }, null), undefined);
  assert.equal(await mark({}, [9]), undefined, "a person with no state");
});

test("a need is open, won or lost by the codes of the agency", async () => {
  const states = async (codes: Codes) => {
    const { items } = await listNeeds(over(recordedExecute, codes).deps, { state: "all" });
    return items.map(n => [n.id, n.state]).sort();
  };
  assert.deepEqual(await states(SERVER_CODES), [
    ["opportunity:501", "open"],
    ["opportunity:502", "open"],
    ["opportunity:503", "won"],
    ["opportunity:504", "lost"]
  ]);
  assert.deepEqual(
    (await states({ open: [1], won: [], lost: [], doNotContact: null })).map(([, s]) => s),
    ["closed", "closed", "open", "closed"]
  );
  const { deps } = over(recordedExecute, { open: [1], won: [], lost: [], doNotContact: null });
  assert.equal((await getNeed(deps, { id: "opportunity:503" })).state, "open");
});

test("with no open state, the open needs fail and name the setting: an empty list would close every need", async () => {
  const { deps, asked } = over(recordedExecute, { open: [], won: [], lost: [], doNotContact: null });
  await assert.rejects(listNeeds(deps, { state: "open" }), e => {
    assert.ok(e instanceof ConnectorError);
    assert.equal(e.code, "invalid");
    assert.match(e.message, /open_states/);
    return true;
  });
  assert.deepEqual(asked, []);
  assert.equal((await listNeeds(deps, { state: "all" })).items.length, 4);
});

test("a page shorter than its own total fails: it would end the list, and everybody after it would read as removed", async () => {
  for (const list of [listPeople, listClients])
    assert.equal(await codeIn(list(over(listed(4000, {}, 30)).deps, {})), "invalid", list.name);
  assert.equal(await codeIn(listNeeds(over(listed(4000, { state: 0 }, 30)).deps, { state: "open" })), "invalid");
  assert.equal(await codeIn(listPeople(over(listed(600, {}, 99)).deps, { after: "2" })), "invalid");
});

test("a page that holds more than its total says fails: that total would end the list, and everybody after it would read as removed", async () => {
  const contradicts =
    (total: number, given: number): Run =>
    async (action, input) => ({
      ...Object(await listed(given)(action, { ...input, page: 1 })),
      meta: { totals: { rows: total } }
    });
  for (const total of [0, 30, 499])
    for (const list of [listPeople, listClients])
      assert.equal(await codeIn(list(over(contradicts(total, 500)).deps, {})), "invalid", `${list.name} ${total}`);
  assert.equal(await codeIn(listNeeds(over(contradicts(0, 500)).deps, { state: "open" })), "invalid");
  assert.equal(await codeIn(listPeople(over(contradicts(600, 500)).deps, { after: "2" })), "invalid");
  /* people who left while the copy ran: the page after the last one is empty, and ends the list */
  assert.equal((await listPeople(over(contradicts(450, 0)).deps, { after: "2" })).next, null);
});

test("a page that does not tell its total fails: nobody knows whether another one follows", async () => {
  for (const meta of [undefined, {}, { totals: {} }, { totals: { rows: null } }, { totals: { rows: "many" } }]) {
    const run: Run = async () => ({ meta, data: [row(1, { state: 0, name: "Invented" })], included: [] });
    for (const list of [listPeople, listClients])
      assert.equal(await codeIn(list(over(run).deps, {})), "invalid", `${list.name} ${JSON.stringify(meta)}`);
    assert.equal(await codeIn(listNeeds(over(run).deps, { state: "open" })), "invalid", JSON.stringify(meta));
  }
  const text: Run = async () => ({ meta: { totals: { rows: "1" } }, data: [row(1, {})], included: [] });
  assert.equal((await listPeople(over(text).deps, {})).next, null, "a number written as text is one");
});

test("the last page is the one that brings the rest", async () => {
  assert.equal((await listPeople(over(listed(30)).deps, {})).next, null);
  assert.equal((await listPeople(over(listed(500)).deps, {})).next, null);
  assert.equal((await listPeople(over(listed(600)).deps, {})).next, "2");
  const last = await listPeople(over(listed(600)).deps, { after: "2" });
  assert.deepEqual([last.items.length, last.next], [100, null]);
  assert.equal((await listPeople(over(listed(0)).deps, {})).next, null);
});

test("two open states of 300 needs are one page: no second one is asked for nothing", async () => {
  const { deps, asked } = over(listed(300, { state: 0 }));
  assert.equal((await listNeeds(deps, { state: "open" })).next, null);
  assert.equal(asked.length, 2);
});

test("a person is read by the number, by the number with its kind, and as a consultant; another id is asked of nobody", async () => {
  assert.deepEqual(personIdOf("801"), { kind: "candidate", crmId: "801" });
  assert.deepEqual(personIdOf("candidate:801"), { kind: "candidate", crmId: "801" });
  assert.deepEqual(personIdOf("resource:7"), { kind: "resource", crmId: "7" });
  assert.deepEqual(personIdOf("resource-7"), { kind: "resource", crmId: "7" });
  for (const none of ["no-such-person", "", "contact:7", "resource-", "8 01"])
    assert.equal(personIdOf(none), null, none);

  const { deps, asked } = over(recordedExecute);
  for (const id of ["801", "candidate:801"]) assert.equal((await getPerson(deps, { id })).id, "candidate:801", id);
  asked.length = 0;
  assert.equal(await codeIn(getPerson(deps, { id: "no-such-person" })), "not-found");
  assert.deepEqual(asked, []);
});

test("one person holds the LinkedIn address and the mark, and a consultant keeps the id they were asked by", async () => {
  const url = "https://www.linkedin.com/in/inv-ysolde";
  const attributes = { state: 9, email1: "ysolde@example.test", socialNetworks: [{ network: "linkedin", url }] };
  const one: Run = async action => ({ data: action.endsWith("Actions") ? [] : row(7, attributes), included: [] });
  const codes = { ...SERVER_CODES, doNotContact: [9] };
  const candidate = await getPerson(over(one, codes).deps, { id: "7" });
  assert.ok(F.getPerson.output.safeParse(candidate).success);
  assert.deepEqual([candidate.linkedin, candidate.doNotContact, candidate.email], [url, true, "ysolde@example.test"]);
  const { deps, asked } = over(one, codes);
  const consultant = await getPerson(deps, { id: "resource-7" });
  assert.equal(consultant.id, "resource-7");
  assert.equal(consultant.linkedin, url);
  assert.ok(!Object.hasOwn(consultant, "doNotContact"), "the states of candidates say nothing of a consultant");
  assert.ok(asked.every(a => a.action.startsWith("getResource") && a.input.id === "7"));
});

test("no answer holds a civility, a birth date or an age", async () => {
  const run = listed(1, { civility: 1, dateOfBirth: "1990-01-01", age: 36 });
  const answer = JSON.stringify(await listPeople(over(run).deps, {}));
  assert.doesNotMatch(answer, /civility|birth|1990|"age"/i);
});
