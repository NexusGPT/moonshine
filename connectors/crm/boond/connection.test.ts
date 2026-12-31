/* A connection to BoondManager made in the window, directly or through Nexus (index.ts): both ways read and save the same, and the test
   tells what is wrong. BoondManager and Nexus are stand-ins that answer the recorded, invented replies.
   Run: node --test connectors/crm/boond/connection.test.ts */
import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { connectTestOutput } from "../../../server/connectors/contracts/_shapes.ts";
import contract from "../../../server/connectors/contracts/crm.ts";
import { codeOf } from "../../../server/connectors/errors.ts";
import create from "./index.ts";
import { onlyCreates } from "./lib/connector/guard.ts";
import { recordedExecute } from "./lib/connector/recorded.ts";
import { type Instead, nexusStandIn, recordedFetch } from "./lib/tests/stand-ins.ts";
import { detailCache } from "./lib/v3/cache.ts";

const F = contract.functions;
const pack = (...values: string[]) => values.map(encodeURIComponent).join("|");
const DIRECT = pack("direct", "ct-invented-1", "ut-invented-1", "ck-invented-1");
const NEXUS = pack("nexus", "", "tool-invented-7", "cred-invented-9", "invented-typed-key-1111");
const NOW = () => new Date("2026-12-10T12:00:00Z");
const MADE: Instead = action => (action === "createCandidate" ? [200, { data: { id: "900" } }] : null);
const codeIn = (answer: Promise<unknown>) =>
  answer.then(
    () => "answered",
    e => codeOf(e)
  );

const servers: { close: () => void }[] = [];
after(() => {
  for (const s of servers) s.close();
});
/** What a detail read found is kept some minutes in the process: the second way would be answered with the first one's. */
const forget = () => {
  detailCache.person.clear();
  detailCache.need.clear();
};
beforeEach(forget);

type Given = Parameters<typeof create>[0];
function direct(instead?: Instead, given: Given = {}) {
  const { fetch, asked } = recordedFetch({ instead });
  return { crm: create({ env: {}, key: DIRECT, now: NOW, fetch, ...given }), asked: () => asked };
}
async function nexus(instead?: Instead, given: Given = {}) {
  const s = await nexusStandIn({ instead });
  servers.push(s.server);
  const crm = create({ env: { CRM_RELAY_BASE_URL: s.base }, key: NEXUS, now: NOW, ...given });
  return { crm, stand: s, asked: () => s.seen.map(({ body }) => ({ action: body.action, input: body.input })) };
}

test("both ways give the same people, clients and needs, in the contract's shapes", async () => {
  const ways = [direct().crm, (await nexus()).crm];
  const read = async (crm: (typeof ways)[number]) => {
    forget();
    const needs = await crm.listNeeds({ state: "all" }),
      people = await crm.listPeople({}),
      clients = await crm.listClients({});
    const need = await crm.getNeed({ id: needs.items[0].id }),
      person = await crm.getPerson({ id: people.items[0].id });
    assert.ok(F.listNeeds.output.safeParse(needs).success && F.listPeople.output.safeParse(people).success);
    assert.ok(F.listClients.output.safeParse(clients).success);
    assert.ok(F.getNeed.output.safeParse(need).success && F.getPerson.output.safeParse(person).success);
    assert.ok(needs.items.length === 4 && people.items.length === 3 && clients.items.length === 3);
    return { needs, people, clients, need, person };
  };
  const [one, other] = [await read(ways[0]), await read(ways[1])];
  assert.deepEqual(one, other);
  assert.equal(one.need.state, "open");
});

const WHO = {
  personId: "found-1",
  name: "Ada Quill",
  emails: ["ada@example.test"],
  fields: { first: "Ada", last: "Quill", email: "ada@example.test" }
};
test("both ways save a person with the same record", async () => {
  for (const { crm, asked } of [direct(MADE), await nexus(MADE)]) {
    assert.ok(crm.writeCandidate);
    assert.deepEqual(crm.writeFields, ["first", "last", "email", "town", "linkedin"]);
    assert.deepEqual(await crm.writeCandidate(WHO), { crmId: "900", created: true });
    assert.deepEqual(asked().at(-1), {
      action: "createCandidate",
      input: {
        data: { type: "candidate", attributes: { firstName: "Ada", lastName: "Quill", email1: "ada@example.test" } }
      }
    });
  }
});

test("both ways find who is there already, and write nothing", async () => {
  for (const { crm, asked } of [direct(MADE), await nexus(MADE)]) {
    const who = { ...WHO, name: "Ysolde Vantreck", emails: ["ysolde.vantreck@example.test"], fields: {} };
    assert.deepEqual(await crm.writeCandidate?.(who), { crmId: "801", created: false });
    assert.ok(asked().every(a => a.action !== "createCandidate"));
    assert.equal((await crm.getPerson({ id: "801" })).id, "candidate:801", "and that number reads them back");
  }
});

test("a save that is asked wrongly is invalid, and a look that fails says that nothing was written", async () => {
  const { crm } = direct(MADE);
  assert.equal(await codeIn(crm.writeCandidate?.({ ...WHO, name: "" }) ?? assert.fail()), "invalid");
  for (const { crm: down } of [direct(() => [500, {}]), await nexus(() => [500, {}])]) {
    const e = await down.writeCandidate?.(WHO).then(
      () => assert.fail("it answered"),
      err => err
    );
    assert.deepEqual([e.code, e.notSent], ["unavailable", true]);
  }
});

test("a new candidate is the one change that passes: nothing there is changed or deleted", async () => {
  const calls: string[] = [];
  const run = onlyCreates(async action => {
    calls.push(action);
    return { data: [] };
  });
  for (const action of ["updateCandidate", "deleteCandidate", "createAction", "createResource", "sendEmail"])
    assert.equal(await codeIn(run(action, {})), "refused", action);
  assert.deepEqual(calls, []);
  await run("searchCandidates", {});
  await run("createCandidate", {});
  assert.deepEqual(calls, ["searchCandidates", "createCandidate"]);
  const { crm, asked } = await nexus(MADE);
  assert.equal(await codeIn(crm.execute("deleteCandidate", { id: "801" })), "refused");
  assert.deepEqual(asked(), []);
});

test("each kind of connection offers what it can do", async () => {
  const IDS = { CRM_TOOL_ID: "tool-invented-7", CRM_CREDENTIAL_ID: "cred-invented-9" };
  const offers = async (given: Given) => {
    const crm = create(given);
    return {
      saves: Object.hasOwn(crm, "writeCandidate") && Object.hasOwn(crm, "writeFields"),
      views: Object.hasOwn(crm, "views") && Object.hasOwn(crm, "viewPeople"),
      waits: await crm.connect.needsKey()
    };
  };
  assert.deepEqual(await offers({ env: {}, key: DIRECT }), { saves: true, views: false, waits: false });
  assert.deepEqual(await offers({ env: {}, key: NEXUS }), { saves: true, views: false, waits: false });
  assert.deepEqual(await offers({ env: IDS, key: "plain" }), { saves: false, views: true, waits: false });
  assert.deepEqual(await offers({ env: { ...IDS, CRM_WRITES: "1" }, key: "plain" }), {
    saves: true,
    views: true,
    waits: false
  });
  assert.deepEqual(await offers({ env: {} }), { saves: false, views: true, waits: true });
  assert.deepEqual(await offers({ env: {}, key: "direct|cut" }), { saves: false, views: false, waits: false });
});

test("a key cut short is refused at each call, and never brings an invented person", async () => {
  const crm = create({ env: {}, key: "direct|cut" });
  for (const answer of [crm.listPeople({}), crm.listClients({}), crm.listNeeds({}), crm.getPerson({ id: "801" })])
    assert.equal(await codeIn(answer), "refused");
  const told = await crm.connect.test({});
  assert.ok(told.state === "failed" && told.code === "refused");
});

const USED = [
  ["getApplicationCurrentUser", {}],
  ["searchCandidates", { page: 1, maxResults: 1 }],
  ["searchCompanies", { page: 1, maxResults: 1 }],
  ["searchOpportunities", { page: 1, maxResults: 1 }],
  ["getApplicationDictionary", {}]
];
test("the test reads the user, one of each list and the states, in five calls, and tells whose account it is", async () => {
  for (const [{ crm, asked }, key] of [
    [direct(), DIRECT],
    [await nexus(), NEXUS]
  ] as const) {
    const told = await crm.connect.test({ key });
    assert.deepEqual(told, { state: "connected", account: "Kadenwyck" });
    assert.ok(connectTestOutput.safeParse(told).success);
    assert.deepEqual(
      asked().map(a => [a.action, a.input]),
      USED
    );
  }
});

const dictionary = (opportunity: object[], candidate: object[]): Instead => {
  return action =>
    action === "getApplicationDictionary" ? [200, { data: { setting: { state: { opportunity, candidate } } } }] : null;
};
const OPEN = { id: 3, value: "En cours", active: true };

test("the test says when no state means do not contact, and fails when none is open", async () => {
  assert.deepEqual(await direct(dictionary([OPEN], [{ id: 1, value: "Vivier" }])).crm.connect.test({}), {
    state: "connected",
    account: "Kadenwyck",
    hidden: ["Do not contact"]
  });
  const none = direct(dictionary([{ ...OPEN, active: false }], []));
  const told = await none.crm.connect.test({});
  assert.ok(told.state === "failed");
  assert.deepEqual([told.code, told.mark], ["invalid", "open-states"]);
  const own = { open_states: 3, do_not_contact_states: "1" };
  const set = direct(dictionary([{ ...OPEN, active: false }], [{ id: 1, value: "Vivier" }]), { own });
  assert.deepEqual(await set.crm.connect.test({}), { state: "connected", account: "Kadenwyck" });
});

test("the states of the agency reach the lists: another agency's 5 is no do not contact", async () => {
  const { crm } = direct(dictionary([OPEN], [{ id: 1, value: "Ne plus contacter" }]));
  assert.deepEqual(
    (await crm.listPeople({})).items.map(p => p.doNotContact),
    [true, false, false]
  );
});

test("every right that is missing is named, with those that were read; a wrong key ends the test at once", async () => {
  const no: Instead = action => (["searchCompanies", "searchOpportunities"].includes(action) ? [403, {}] : null);
  for (const { crm } of [direct(no), await nexus(no)]) {
    const told = await crm.connect.test({});
    assert.ok(told.state === "failed" && connectTestOutput.safeParse(told).success);
    assert.deepEqual([told.code, told.missing, told.read], ["refused", ["Companies", "Opportunities"], ["Candidates"]]);
  }
  const wrong = direct(() => [422, { errors: [{ code: "1001" }] }]);
  const told = await wrong.crm.connect.test({});
  assert.ok(told.state === "failed");
  assert.deepEqual([told.code, told.mark, told.missing], ["refused", "keys", undefined]);
  assert.equal(wrong.asked().length, 1);
});

test("a full month, a wrong Nexus key and an outage are each told as what they are", async () => {
  const told = async (crm: ReturnType<typeof create>) => {
    const t = await crm.connect.test({});
    assert.ok(t.state === "failed" && connectTestOutput.safeParse(t).success);
    return { code: t.code, mark: t.mark, retryAfter: t.retryAfter };
  };
  const month = direct(() => [422, { errors: [{ code: 1216 }] }]);
  /* no wait is told: the window would lock its button for twelve hours, and an agency can buy calls before that */
  assert.deepEqual(await told(month.crm), { code: "rate-limited", mark: "quota", retryAfter: undefined });
  const busy = direct(() => [429, {}]);
  assert.deepEqual(await told(busy.crm), { code: "rate-limited", mark: undefined, retryAfter: undefined });
  const { crm, stand } = await nexus();
  stand.setStatus(401);
  assert.deepEqual(await told(crm), { code: "refused", mark: "nexus-key", retryAfter: undefined });
  stand.setStatus(503);
  assert.deepEqual(await told(crm), { code: "unavailable", mark: undefined, retryAfter: undefined });
});

test("a setting that names no state of the agency is told as that", async () => {
  const told = await direct(undefined, { own: { open_states: 99 } }).crm.connect.test({});
  assert.ok(told.state === "failed" && connectTestOutput.safeParse(told).success);
  assert.deepEqual([told.code, told.mark], ["invalid", "states-setting"]);
});

test("the test after a copy, made with the kept key, does not read the states again: calls are counted by the month", async () => {
  const { crm, asked } = direct();
  await crm.listPeople({});
  const before = asked().length;
  assert.equal((await crm.connect.test({ key: DIRECT })).state, "connected");
  assert.equal(asked().length - before, 4);
});

test("a person of the account before is not shown for the new one's person of the same number", async () => {
  const one = direct();
  assert.equal((await one.crm.getPerson({ id: "801" })).name, "Ysolde Vantreck");
  const other = direct(action =>
    action.startsWith("getCandidate") && !action.endsWith("Actions")
      ? [200, { data: { id: "801", attributes: { firstName: "Saskia", lastName: "Ondervel" } } }]
      : null
  );
  assert.equal((await other.crm.getPerson({ id: "801" })).name, "Saskia Ondervel");
});

test("the installation with the ids on the server says why its test failed, in a form the window can show", async () => {
  const IDS = { CRM_TOOL_ID: "tool-invented-7", CRM_CREDENTIAL_ID: "cred-invented-9" };
  const told = async (env: { [name: string]: string }, key?: string) => {
    const t = await create({ env }).connect.test({ key });
    assert.ok(t.state === "failed" && connectTestOutput.safeParse(t).success);
    return [t.code, t.mark];
  };
  const { stand } = await nexus();
  assert.deepEqual(await told({}), ["not-connected", "server-ids"]);
  assert.deepEqual(await told({ ...IDS, CRM_RELAY_BASE_URL: stand.base }), ["not-connected", "server-key"]);
  stand.setStatus(401);
  assert.deepEqual(await told({ ...IDS, CRM_RELAY_BASE_URL: stand.base }, "invented"), ["unavailable", undefined]);
});

test("way says which boxes to draw, and never a value of the key", async () => {
  const crm = create({ env: {} });
  for (const [key, state] of [
    [DIRECT, "direct"],
    [NEXUS, "nexus"],
    ["plain", "server"],
    [undefined, "none"],
    ["direct|cut", "broken"]
  ] as const)
    assert.deepEqual(await crm.connect.way({ key }), { state });
  assert.deepEqual(await direct().crm.connect.way({}), { state: "direct" }, "with no key given, the one that is kept");
});

test("an older installation is known by the ids on its server, also before it has a key", async () => {
  const env = { CRM_TOOL_ID: "tool-invented-7", CRM_CREDENTIAL_ID: "cred-invented-9" };
  assert.deepEqual(await create({ env }).connect.way({}), { state: "server" });
  assert.equal(await create({ env }).connect.needsKey(), true, "nothing is kept, so the window is told of no key");
  assert.deepEqual(await create({ env: { CRM_TOOL_ID: "tool-invented-7" } }).connect.way({}), { state: "none" });
});

test("a test made long after the last copy reads the states again: the agency may have changed them since", async () => {
  let at = NOW().getTime(),
    states: object[] = [{ id: 1, value: "Vivier" }];
  const { crm, asked } = direct((action, input) => dictionary([OPEN], states)(action, input), {
    now: () => new Date(at)
  });
  const first = await crm.connect.test({ key: DIRECT });
  assert.ok(first.state === "connected");
  assert.deepEqual(first.hidden, ["Do not contact"]);
  states = [{ id: 1, value: "Do not contact" }];
  at += 10 * 60_000 + 1;
  const before = asked().length,
    later = await crm.connect.test({ key: DIRECT });
  assert.ok(later.state === "connected");
  assert.equal(later.hidden, undefined);
  assert.equal(asked().length - before, 5);
});

test("a typed key that fails changes nothing: the kept one still answers", async () => {
  const { crm } = direct();
  const told = await crm.connect.test({ key: "direct|cut" });
  assert.equal(told.state, "failed");
  assert.equal((await crm.listPeople({})).items.length, 3);
});

test("the recorded search of a full name takes the two names as BoondManager does", async () => {
  const asked = { keywords: "Vantreck#Ysolde", keywordsType: "fullName", page: 1, maxResults: 500 };
  const answer = Object(await recordedExecute("searchCandidates", asked));
  assert.equal(answer.data.length, 1);
});
