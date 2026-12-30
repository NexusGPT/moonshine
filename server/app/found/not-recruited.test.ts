/* A people search and the team's rules of contact: whom an agency may not contact joins no need, and a company it does not recruit from is
   left out before anybody is paid for. On a real Postgres: a scratch database of this file (_harness.ts), dropped at the end. No outside
   call: any fetch throws. Invented people only.
   Run: node --test server/app/found/not-recruited.test.ts */
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { fileURLToPath } from "node:url";
import { scratch } from "./_harness.ts";
import type { CriteriaInput, SearchInput } from "../../connectors/contracts/people-search.ts";
import { createDatabase, type Database } from "../db/database.ts";
import { ApiError } from "../router.ts";
import { forgetSettings } from "../../settings/load.ts";
import * as DOOR from "./people-connector.ts";
import * as RUN from "../routes/v3/people-run.ts";

globalThis.fetch = async () => {
  throw new Error("a test asked an outside address");
};
const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));
let S: Awaited<ReturnType<typeof scratch>>, db: Database;
before(async () => {
  S = await scratch("notrecruited", { found: false });
  const m = spawnSync(process.execPath, [at("../migrations/run.ts"), "up"], {
    env: { ...process.env, DATABASE_URL: S.url },
    encoding: "utf8"
  });
  assert.equal(m.status, 0, `migrations failed: ${m.stderr}`);
  db = createDatabase({ connectionString: S.url });
  process.env.MOONSHINE_SETTINGS = at("../../connectors/fixtures/settings.yaml");
  forgetSettings();
});
after(async () => {
  DOOR.plantForTests();
  await db?.close();
  if (S) await S.drop();
  delete process.env.MOONSHINE_SETTINGS;
  forgetSettings();
});
const store = (key: string, value: unknown) =>
  db.query(
    `insert into app_state (key, value, updated_by) values ($1, $2::jsonb, 'test')
     on conflict (key) do update set value = excluded.value`,
    [key, JSON.stringify({ v: 1, d: value })]
  );
beforeEach(async () => {
  DOOR.plantForTests();
  DOOR.forgetConnectorCalls();
  await store("x.needs", [
    { uid: "n1", need: "Buyer", client: "Brivane" },
    { uid: "n2", need: "Planner", client: "Lumenhal" }
  ]);
  await store("x.team", { rules: { cliEdited: true, clients: ["Talmerei"], agency: "Folio Search" } });
});

async function run(body: object) {
  const r = RUN.routes.find(x => x.method === "POST" && x.path === "/api/v3/people-search/run");
  assert.ok(r);
  const req = new IncomingMessage(new Socket());
  req.headers = { "x-vibe-auth-via": "session", "x-vibe-user-id": "u-1" };
  const answer = await r.handler({
    req,
    res: new ServerResponse(req),
    url: new URL("http://127.0.0.1/api/v3/people-search/run"),
    requestId: "not-recruited",
    twin: false,
    params: {},
    query: new URLSearchParams(),
    db,
    readJson: async () => body,
    json: () => {},
    fail: (c, m, f = null) => {
      throw new ApiError(c, m, f);
    }
  });
  return JSON.parse(JSON.stringify(answer));
}
const person = (id: string, company: string) => ({
  id,
  name: `Invented ${id}`,
  headline: null,
  location: null,
  url: `https://www.linkedin.com/in/invented-${id}`,
  positions: [{ title: "Buyer", company, from: "2022", to: null, current: true }],
  education: [],
  skills: [],
  languages: []
});
const criteria = { titles: ["Buyer"], fields: { comp: { inc: [], exc: ["Orvanne"] } } };
const ids = (a: { people: { id: string }[] }) => a.people.map(p => p.id);

test("somebody at a company nobody is recruited from does not join the need, and the answer says how many and why", async () => {
  DOOR.plantForTests("fixture", "search", async () => ({
    people: [
      person("free", "Quenlis"),
      person("listed", "Talmerei SA"),
      person("theclient", "Brivane"),
      person("ours", "Folio Search"),
      person("otherclient", "Lumenhal")
    ],
    total: 5,
    next: null
  }));
  const a = await run({ criteria, needId: "n1", max: 10 });
  assert.deepEqual(ids(a), ["free", "otherclient"], "the client of another need is not on the list the team saved");
  assert.equal(a.progress.taken, 2);
  assert.deepEqual(a.progress.ruledOut, [{ why: "works at a company the agency does not recruit from", n: 3 }]);
  const { rows } = await db.query("select need_id from found_person_source where run_id = $1", [a.runId]);
  assert.deepEqual(
    rows.map(r => r.needId),
    ["n1", "n1", "n1", "n1", "n1"],
    "who was paid for is kept, for the list may change"
  );
});

test("whom a run leaves out counts in the most it may take, and is not asked for again", async () => {
  const asked: { size?: number; exclude?: string[] }[] = [];
  DOOR.plantForTests("fixture", "search", async ({ size, exclude }: SearchInput) => {
    asked.push({ size, exclude });
    return asked.length === 1
      ? { people: [person("a", "Quenlis"), person("b", "Talmerei")], total: null, next: 2 }
      : { people: [person("c", "Quenlis")], total: null, next: 3 };
  });
  const first = await run({ criteria, needId: "n1", max: 3 });
  assert.equal(first.status, "running");
  assert.deepEqual(ids(first), ["a"]);
  const then = await run({ runId: first.runId });
  assert.deepEqual(ids(then), ["c"]);
  assert.equal(then.status, "done", "three people were paid for");
  assert.equal(asked[1].size, 1);
  assert.deepEqual([...(asked[1].exclude ?? [])].sort(), ["a", "b"]);
});

test("a connector that searches the criteria is told the companies, the same on every page of a run", async () => {
  const sent: (string[] | undefined)[] = [];
  DOOR.plantForTests("fixture", "searchCriteria", async ({ criteria: c, page }: CriteriaInput) => {
    sent.push(c.fields?.comp?.exc);
    return { people: [person(`p${page}`, "Quenlis")], total: null, next: Number(page) + 1 };
  });
  const a = await run({ criteria, needId: "n1", max: 2 });
  await store("x.team", { rules: { cliEdited: true, clients: [] } });
  await run({ runId: a.runId });
  const all = ["Orvanne", "Brivane", "Folio Search", "Talmerei"];
  assert.deepEqual(sent, [all, all]);
});

test("a search of no need holds the team's list too", async () => {
  DOOR.plantForTests("fixture", "search", async () => ({
    people: [person("x", "Brivane"), person("y", "Talmerei")],
    total: 2,
    next: null
  }));
  assert.deepEqual(ids(await run({ criteria, max: 5 })), ["x"]);
});

test("a search for people of such companies alone is refused in words, and nothing is asked: who works there now, not who did", async () => {
  let asked = 0;
  DOOR.plantForTests("fixture", "searchCriteria", async () => {
    asked += 1;
    return { people: [], total: 0, next: null };
  });
  const at = (inc: string[], when?: string) => ({ titles: ["Buyer"], fields: { comp: { inc, exc: [], when } } });
  await assert.rejects(
    run({ criteria: at(["Talmerei", "Brivane"]), needId: "n1" }),
    /^ApiError: Your team does not recruit from Talmerei and Brivane, so this search can find nobody\./
  );
  assert.equal(asked, 0);
  await run({ criteria: at(["Talmerei", "Quenlis"]), needId: "n1" });
  await run({ criteria: at(["Talmerei"], "past"), needId: "n1" });
  assert.equal(asked, 2);
});
