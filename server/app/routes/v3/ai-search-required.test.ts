// node --test server/app/routes/v3/ai-search-required.test.ts : the required and offered keyword groups of the two routes that answer
// searchFields: the first group and those of the client's must-haves, or write-search's first 3; the others are offered in key.more. Through the app's router over HTTP, both AI
// steps faked by the FAKE step runner of _ai-fake-runner.ts (no AI call). Invented texts only.
// AI_ROUTE_FILE / WRITE_SEARCH_ROUTE_FILE=<absolute path> test another copy (beside this file, its name starting with "_").
import test, { before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { startFake, useFake, envelope, STEPS, SEARCH_STEP } from "./_ai-fake-runner.ts";
import { portOf } from "../../../port-of.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const AI_FILE = process.env.AI_ROUTE_FILE || path.join(HERE, "ai.ts");
const WS_FILE = process.env.WRITE_SEARCH_ROUTE_FILE || path.join(HERE, "ai-write-search.ts");
const { createAppRouter } = await import(pathToFileURL(path.join(HERE, "../../router.ts")).href);

const TEXT =
  "Invented job: a bid manager in Ghent for tenders, public procurement, BIM, rail and cost control, French required.";
const READ_OUT = {
  noNeed: false,
  title: "Bid manager",
  criteria: [
    { text: "Speaks French", priority: "must-have", factor: "languages", origin: "stated", quote: "French required" }
  ],
  conditions: [],
  questions: []
};
const kw = (concept, en, from) => ({ concept, fr: [], nl: [], en, from });
const SEARCH_OUT = {
  plan: "Invented reading.",
  noSearch: false,
  location: [{ value: "Ghent", from: "in Ghent" }],
  languages: [{ value: "French", level: null, from: "French required" }],
  keywords: [
    kw("Tender", ["tender", "bid"], "tenders"),
    kw("Public procurement", ["public procurement"], "public procurement"),
    kw("BIM", ["bim"], "BIM"),
    kw("Rail", ["rail", "railway"], "rail"),
    kw("Cost control", ["cost control"], "cost control")
  ],
  pastCompanies: [],
  currentCompanies: [],
  schools: [],
  fieldsOfStudy: [],
  years: null,
  notes: []
};
const MORE = from =>
  [
    ["Tender", ["tender", "bid"]],
    ["Public procurement", ["public procurement"]],
    ["BIM", ["bim"]],
    ["Rail", ["rail", "railway"]],
    ["Cost control", ["cost control"]]
  ]
    .slice(from)
    .map(([label, words]) => ({ label, words }));

let fake, server, base, root;
before(async () => {
  fake = await startFake();
  root = fs.mkdtempSync(path.join(os.tmpdir(), "app-required-root-"));
  fs.symlinkSync(AI_FILE, path.join(root, "ai.ts"));
  fs.symlinkSync(WS_FILE, path.join(root, "ai-write-search.ts"));
  const router = await createAppRouter({ db: null, twin: false, roots: [root] });
  assert.deepEqual(router.report().failed, [], "the route files load in the router");
  server = http.createServer((req, res) => router.handle(req, res, new URL(req.url ?? "/", "http://127.0.0.1")));
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${portOf(server)}`;
});
after(async () => {
  if (server)
    await new Promise(r => {
      server.closeAllConnections();
      server.close(r);
    });
  if (fake) await fake.close();
  if (root) fs.rmSync(root, { recursive: true, force: true });
});
beforeEach(() => {
  useFake(fake);
  fake.seen.length = 0;
  fake.reply = req => ({ status: 200, body: envelope(req.step === SEARCH_STEP ? SEARCH_OUT : READ_OUT) });
});
const keep = { error: console.error, log: console.log };
const post = async (name, body) => {
  console.error = () => {};
  console.log = () => {};
  try {
    const r = await fetch(`${base}/api/v3/ai/${name}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-vibe-auth-via": "session", "x-vibe-user-id": "invented-user" },
      body: JSON.stringify(body)
    });
    return { status: r.status, body: await r.json() };
  } finally {
    Object.assign(console, keep);
  }
};

test("G5 read-need's searchFields require the first group and offer the 4 others; its search is unchanged", async () => {
  const r = await post("read-need", { text: TEXT });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.ok(
    fake.seen.some(s => s.step === STEPS["read-need"]) && fake.seen.some(s => s.step === SEARCH_STEP),
    "both steps asked"
  );
  assert.deepEqual(r.body.searchFields.key, {
    inc: ["tender", "bid"],
    groups: [["tender", "bid"]],
    labels: ["Tender"],
    more: MORE(1)
  });
  assert.deepEqual(r.body.searchFields.loc, { inc: ["Ghent"] });
  assert.equal(r.body.search.keywords.length, 5, "the writer's search keeps its 5 groups");
});

test("G5 write-search's fields require up to the first three groups and offer the 2 others", async () => {
  const r = await post("write-search", { sentence: TEXT });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.available, true);
  assert.deepEqual(r.body.fields.key, {
    inc: ["tender", "bid", "public procurement", "bim"],
    groups: [["tender", "bid"], ["public procurement"], ["bim"]],
    labels: ["Tender", "Public procurement", "BIM"],
    more: MORE(3)
  });
  assert.deepEqual(
    Object.keys(r.body),
    ["available", "search", "fields", "notes", "ms", "check", "sample"],
    "nothing else of the answer changes but check (round 4) and sample"
  );
  assert.deepEqual(
    r.body.check,
    { outcome: "no-specialty", dropped: 0, added: 0, offered: 0, ignored: 0, ms: 0 },
    "the writer names no specialty: the check is not called"
  );
});

test("G5 sample: the steps answered by the canned runner with sample true give sample true on both routes; no sample, sample false", async () => {
  assert.equal((await post("read-need", { text: TEXT })).body.sample, false);
  assert.equal((await post("write-search", { sentence: TEXT })).body.sample, false);
  fake.reply = req => ({ output: req.step === SEARCH_STEP ? SEARCH_OUT : READ_OUT, sample: true });
  assert.equal((await post("read-need", { text: TEXT })).body.sample, true);
  assert.equal((await post("write-search", { sentence: TEXT })).body.sample, true);
});

const said = (text, priority, quote, factor = "experience") => ({ text, priority, factor, origin: "stated", quote });
const EMAIL =
  "We look for a business analyst, 4 to 8 years as an analyst. They must already have worked on regulatory reporting. " +
  "Solvency II or IFRS 17 is ideal. It would be great if they know SQL.";
const EMAIL_READ = {
  ...READ_OUT,
  title: "Business analyst",
  criteria: [
    said("4 to 8 years as analyst", "nice-to-have", "4 to 8 years as an analyst"),
    said("Regulatory reporting", "must-have", "They must already have worked on regulatory reporting."),
    said("Solvency II or IFRS 17", "nice-to-have", "Solvency II or IFRS 17 is ideal"),
    said("SQL", "nice-to-have", "It would be great if they know SQL")
  ]
};
const EMAIL_SEARCH = {
  ...SEARCH_OUT,
  location: [],
  languages: [],
  keywords: [
    kw("Business analysis", ["business analyst"], "business analyst"),
    kw("SQL", ["sql"], "SQL"),
    kw("Regulatory reporting", ["regulatory reporting"], "worked on regulatory reporting"),
    kw("Solvency II or IFRS 17", ["solvency ii", "ifrs 17"], "Solvency II or IFRS 17")
  ],
  years: { min: 4, max: 8, from: "4 to 8 years as an analyst" }
};
const answers = (read, search) => {
  fake.reply = req => ({ status: 200, body: envelope(req.step === SEARCH_STEP ? search : read) });
};

test("what the client requires is searched, and a wish is only offered", async () => {
  answers(EMAIL_READ, EMAIL_SEARCH);
  const { searchFields, search } = (await post("read-need", { text: EMAIL })).body;
  assert.deepEqual(searchFields.key.labels, ["Business analysis", "Regulatory reporting"]);
  assert.deepEqual(
    searchFields.key.more.map(g => g.label),
    ["SQL", "Solvency II or IFRS 17"]
  );
  assert.deepEqual(
    search.keywords.slice(0, 2).map(g => g.concept),
    ["Business analysis", "Regulatory reporting"],
    "the page takes the first groups as the required ones"
  );
});

test("the main work is a must-have, and the other words of its sentence are only offered", async () => {
  const work = priority => ({
    ...READ_OUT,
    criteria: [
      {
        text: "Bid management",
        priority,
        factor: "experience",
        origin: "stated",
        quote: "a bid manager in Ghent for tenders, public procurement, BIM, rail"
      }
    ]
  });
  const asked = async priority => {
    fake.reply = req => ({ status: 200, body: envelope(req.step === SEARCH_STEP ? SEARCH_OUT : work(priority)) });
    const { status, body } = await post("read-need", { text: TEXT });
    assert.equal(status, 200, JSON.stringify(body));
    return [body.criteria[0].type, body.criteria[0].weight, body.searchFields.key.labels];
  };
  assert.deepEqual(await asked("main-work"), ["hard", 3, ["Tender"]]);
  assert.deepEqual(
    await asked("must-have"),
    ["hard", 3, ["Tender", "Public procurement", "BIM", "Rail"]],
    "what the client's own words require is still searched"
  );
});

test("years the text asks for stay a filter, also when their criterion is a nice-to-have", async () => {
  answers(EMAIL_READ, EMAIL_SEARCH);
  const { search, searchFields } = (await post("read-need", { text: EMAIL })).body;
  assert.deepEqual(searchFields.years, { inc: [], range: { min: 4, max: 8 } });
  assert.deepEqual(search.notes, []);
});

/** the answer a step's case holds, given to the route as the step's own */
const caseOf = name =>
  JSON.parse(fs.readFileSync(path.join(HERE, "../../../../ai-steps/write-keywords/cases", `${name}.json`), "utf8"));

test("years and a language the text only wishes for leave nobody out, and the notes say so", async () => {
  const { input, expected } = caseOf("09-wished-years-and-language");
  answers({ ...READ_OUT, criteria: [] }, expected);
  const { search, searchFields } = (await post("read-need", { text: input.text })).body;
  assert.deepEqual([search.years, searchFields.years], [null, undefined]);
  assert.deepEqual(searchFields.lang.inc, ["French"]);
  assert.match(search.notes.join(" "), /English is a plus.*5 years of experience are a wish/);
});
