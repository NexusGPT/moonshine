/* The first run of a new need is read a page at a time, and says how it stands (run.ts). Invented people only.
   Run: node --test public/app/ui/newneed/run.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";

const plain = { addEventListener() {}, body: { dataset: {} } };
const answers: object[] = [],
  asked: string[] = [];
for (const [name, value] of Object.entries({
  window: plain,
  document: plain,
  location: { search: "?nostore=1" },
  fetch: async (_url: string, init: { body: string }) => {
    asked.push(init.body);
    return Response.json(answers.shift() ?? {});
  }
}))
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
const { noteRefused, noteRun, pages, person, runsFirst } = await import("./run.ts"),
  { HELD } = await import("../searches/base.ts"),
  { S } = await import("./state.ts"),
  { readSearchForm } = await import("./search.ts"),
  { keepOnce } = await import("../searches/need-add.ts"),
  { pdlPerson } = await import("../searches/person.ts");

const page = (n: number, status: string, more: object = {}) => ({
  ...{ runId: "run-invented", status, at: `2026-12-01T09:00:0${n}.000Z` },
  people: [{ id: `inv-${n}`, name: `Invented Person ${n}` }],
  ...more
});
/** the people each answer brought, in the order the need gets them */
async function read(first: Parameters<typeof pages>[0], ...rest: object[]) {
  answers.splice(0, answers.length, ...rest);
  asked.length = 0;
  const got: (string | undefined)[] = [];
  for await (const a of pages(first)) got.push(...(a.people ?? []).map(p => p.name));
  return got;
}

test("a run is read to its end, one page a request, each page handed on before the next is asked", async () => {
  const names = await read(page(1, "running"), page(2, "running"), page(3, "done"));
  assert.deepEqual(names, ["Invented Person 1", "Invented Person 2", "Invented Person 3"]);
  assert.deepEqual(asked, [JSON.stringify({ runId: "run-invented" }), JSON.stringify({ runId: "run-invented" })]);
});

test("a run that waits, or that another request reads, is left to the server", async () => {
  assert.equal((await read(page(1, "running", { waiting: true }))).length, 1);
  assert.equal(asked.length, 0);
  assert.equal((await read(page(1, "running"), page(1, "running", { people: [] }))).length, 1);
  assert.equal(asked.length, 1);
});

test("a first search runs only now, on a people search that is ready: the last button promises no other", () => {
  Object.assign(S, { first: "now", src: new Set(["LinkedIn", "CRM"]), srch: null });
  assert.equal(runsFirst(), false, "nobody is asked for: the people search would refuse it");
  S.srch = readSearchForm({ keywords: [{ concept: "Crane", en: ["crane"] }] });
  assert.equal(runsFirst(), true);
  assert.equal(runsFirst(true), false, "no people search is ready: a CRM alone runs nothing");
  S.first = "tomorrow";
  assert.equal(runsFirst(), false, "it runs tomorrow");
  S.first = "now";
  S.src.delete("LinkedIn");
  assert.equal(runsFirst(), false, "only the CRM is searched");
});

test("a person a search finds again is the one kept before, under either id, and one kept without an address is read again", async () => {
  const found = pdlPerson(
      { id: "inv-1", name: "Invented Person", linkedin: "linkedin.com/in/invented-person", years: 7 },
      0
    ),
    kept: { id: string; linkedin?: string }[] = [],
    X = JSON.parse("{}"),
    K = (...P: object[]) => JSON.parse(JSON.stringify({ P }));
  X.keepFound = async (p: { id: string }) => {
    kept.push(p);
    return p;
  };
  for (const id of ["inv-1", "pdl-inv-1"]) await keepOnce(K({ id, xf: 1, pdl: true }), X, found, {});
  await keepOnce(K(), X, found, {});
  assert.deepEqual(
    kept.map(p => [p.id, p.linkedin]),
    ["inv-1", "pdl-inv-1", "pdl-inv-1"].map(id => [id, "https://linkedin.com/in/invented-person"])
  );
  const own = await keepOnce(K({ id: "own-1", roster: "inv-1" }), X, found, {});
  assert.deepEqual([own?.id, kept.length], ["own-1", 3], "a person of the agency is never kept twice");
});

test("the first search keeps who the team's rules left out, as every run does, so it is said again after a reload", () => {
  const s = JSON.parse('{ "found": 0, "f": { "rep": "once" } }'),
    X = JSON.parse("{}"),
    ruledOut = [{ why: "A person at the client", n: 1 }];
  X.save = () => {};
  noteRun(X, s, { ...page(1, "done", { people: [] }), progress: { taken: 0, total: 0, done: true, ruledOut } });
  assert.deepEqual(s.run.ruledOut, ruledOut);
  assert.equal(s.run.status, "done");
});

test("a person of the first search keeps the run that found them, so their details can still be asked after a reload", async () => {
  const kept: { runId?: string | null }[] = [],
    X = JSON.parse("{}");
  X.keepFound = async (p: { runId?: string }) => {
    kept.push(p);
    return p;
  };
  await person(JSON.parse('{ "P": [] }'), X, { id: "inv-9", name: "Invented Person" }, "Search", "run-invented");
  assert.equal(kept[0]?.runId, "run-invented");
});

test("the first search that stops for credits is kept as that, so the need says it after a reload", () => {
  const s = JSON.parse('{ "found": 0, "f": { "rep": "once" } }'),
    X = JSON.parse("{}");
  X.save = () => {};
  noteRun(X, s, { runId: "run-invented", status: "failed", error: "no credits", outOfCredits: true });
  assert.equal(s.pdlMiss?.t, "credits");
});

test("a first search that fails is kept as failed with its reason, and the page's own list of searches is read again", () => {
  const X = JSON.parse("{}"),
    failed = (more: object) => {
      const s = JSON.parse('{ "found": 0, "state": "Not run yet", "f": { "rep": "once" } }');
      HELD.m = JSON.parse('{ "n": 1, "L": [] }');
      noteRun(X, s, { runId: "run-invented", status: "failed", error: "It did not answer", ...more });
      return s;
    };
  X.save = () => {};
  assert.equal(failed({ outOfCredits: true }).state, "Failed");
  assert.equal(HELD.m?.n, -1, "Searches held the search as it was before the run: its key, and Not run yet");
  assert.deepEqual(failed({}).pdlMiss, { t: "run", msg: "It did not answer" });
  const s = failed({});
  noteRun(X, s, page(1, "done"));
  assert.deepEqual(
    [s.state, s.pdlMiss],
    ["Done", undefined],
    "a later run that ends well says nothing of the old failure"
  );
  assert.equal(s.last, "2026-12-01T09:00:01.000Z", "it ran when the server says, not when this page read it");
});

test("a first search the server refuses did not run: it says so, and its key is spent", () => {
  const X = JSON.parse("{}"),
    s = JSON.parse('{ "state": "Not run yet", "runKey": "nn-invented" }');
  X.save = () => {};
  noteRefused(X, s, "The people search cannot read these criteria.");
  assert.deepEqual(
    [s.state, s.runKey, s.pdlMiss],
    ["Failed", "", { t: "error", msg: "The people search cannot read these criteria" }]
  );
});
