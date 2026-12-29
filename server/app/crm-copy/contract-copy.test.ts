// node --test server/app/crm-copy/contract-copy.test.ts : the copy through the CRM contract, on the fixture CRM connector
// (server/connectors/fixtures/crm createFixtureCrm), and the seeded sample against a copy over the sample connector; scratch databases
// <prefix>crm_copy_engine_<pid> and <prefix>crm_copy_engine_<pid>_seed, dropped at the end (prefix: JOURNEYS_DB_PREFIX, else ms_scratch_).
// DATABASE_URL names the Postgres server (its database is used only to create and drop the scratch ones). Invented data only.
import { test, before, after, mock } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { createDatabase } from "../db/index.ts";
import { createContractCopy } from "./contract-copy.ts";
import { createSyncEngine } from "./run.ts";
import { ConnectorError } from "../../connectors/errors.ts";
import { readOneRequest } from "./read/one-request.ts";
import { readOpenRequests } from "./read/open-requests.ts";
import { readPerson } from "./read/person.ts";
import { parseOpenRequests } from "./read/requests.ts";
import { engineFor, wireCrmSyncConnector } from "./engine.ts";
import { readLiveHistory } from "./read/live-history.ts";
import { createFixtureCrm } from "../../connectors/fixtures/crm/index.mjs";
import { createSample } from "../../../connectors/crm/sample/index.ts";
import { seedSample, SAMPLE_CRM } from "../../../scripts/seed-sample.ts";
import { up as applyDatabaseSteps } from "../migrations/runner.ts";
import { testDatabaseUrl } from "../db/test-server.ts";

const SERVER = new URL(testDatabaseUrl("postgres"));
const NAME = `${process.env.JOURNEYS_DB_PREFIX || "ms_scratch_"}crm_copy_engine_${process.pid}`;
const at = db => {
  const u = new URL(SERVER);
  u.pathname = `/${db}`;
  return u.href;
};
const admin = async sql => {
  const c = new pg.Client({ connectionString: at("postgres") });
  await c.connect();
  try {
    await c.query(sql);
  } finally {
    await c.end();
  }
};
const PEOPLE = [
  {
    id: "f1",
    name: "Ines Vandaal",
    headline: "Planner",
    email: "ines.vandaal@example.test",
    location: "Ghent",
    skills: ["planning"],
    positions: [],
    history: []
  },
  {
    id: "f2",
    name: "Quillon Varga",
    headline: "Site engineer",
    email: null,
    location: null,
    skills: [],
    positions: [],
    history: []
  },
  {
    id: "f3",
    name: "Quillon Feltrane",
    headline: null,
    email: null,
    location: "Leuven",
    skills: ["costs"],
    positions: [],
    history: []
  }
];
const lines: string[] = [];
const atOnce = async () => {}; /* no test waits */
let db: import("./schema.ts").Database;

before(async () => {
  await admin(`drop database if exists ${NAME} with (force)`);
  await admin(`create database ${NAME}`);
  db = createDatabase({ connectionString: at(NAME), applicationName: "contract-copy-test" });
});
after(async () => {
  if (db) await db.close();
  await admin(`drop database if exists ${NAME} with (force)`);
});

const people = async () =>
  (await db.query("select id, first_name, last_name, removed_at from crm_person order by id")).rows;
const lastRun = async () => {
  const { rows }: import("../db/database.ts").Rows<{ state: string; progress: import("./contract-copy.ts").Progress }> =
    await db.query("select state, progress from crm_sync_run order by started_at desc limit 1");
  return rows[0];
};

test("two pages of people are copied, a second run doubles nothing, a line gone is marked removed, a page that throws counts as failed", async () => {
  const fx = createFixtureCrm({
    people: [
      ...PEOPLE,
      { ...PEOPLE[0], id: "f4", name: "Ysolde Vantreck", gender: "invented", birthDate: "2000-01-01" }
    ],
    pageSize: 2
  });
  const copy = createContractCopy({
    db,
    name: "fixture",
    connector: fx.connector,
    log: l => lines.push(l),
    sleep: atOnce
  });

  assert.deepEqual(await copy.start({ kind: "manual", by: "noor@example.com" }).then(r => r.started), true);
  await copy.idle();
  let run = await lastRun();
  assert.equal(run.state, "done");
  assert.deepEqual(
    run.progress.objects.people,
    { read: 4, written: 4, failed: 0, pagesFailed: 0, removed: 0, before: 0, whole: true },
    "two pages of people"
  );
  assert.equal(run.progress.objects.clients.written, 2);
  assert.equal(run.progress.objects.needs.written, 1, "the open need only");
  assert.equal((await people()).length, 4);
  const raw = JSON.stringify((await db.query("select * from crm_person")).rows);
  assert.ok(!/gender|birth|2000-01-01/i.test(raw), "no gender and no birth date stored");

  await copy.start({ kind: "manual" });
  await copy.idle();
  assert.equal((await people()).length, 4, "a second run doubles nothing");
  assert.equal(
    (await db.query("select count(*)::int as n from crm_company where raw ->> 'connector' = 'fixture'")).rows[0].n,
    2
  );

  fx.held.people.splice(1, 1); /* f2 is no longer listed */
  await copy.start({ kind: "manual" });
  await copy.idle();
  const after3 = await people();
  assert.equal(after3.length, 4, "never deleted");
  assert.deepEqual(
    after3.filter(p => p.removedAt).map(p => p.id),
    ["candidate:f2"],
    "the line gone is marked removed"
  );
  assert.equal((await lastRun()).progress.objects.people.removed, 1);

  fx.held.failPage = 2;
  fx.held.failWith = { code: "not-found" };
  await copy.start({ kind: "manual" });
  await copy.idle();
  run = await lastRun();
  assert.equal(run.state, "done", "the run goes on after a failed page");
  assert.deepEqual(
    [run.progress.objects.people.read, run.progress.objects.people.failed],
    [2, 1],
    "the page that throws counts as failed"
  );
  assert.equal(run.progress.objects.clients.read, 2, "the next object is read");
  assert.equal((await people()).filter(p => p.removedAt).length, 1, "a list with a failed page marks nothing removed");

  const broken = createFixtureCrm({ failPage: 1, failWith: { code: "not-found" } });
  const brokenConnector = { ...broken.connector, listClients: notFound, listNeeds: notFound };
  const none = createContractCopy({ db, name: "fixture", connector: brokenConnector, log: l => lines.push(l) });
  await none.start({ kind: "manual" });
  await none.idle();
  run = await lastRun();
  assert.equal(run.state, "failed", "a run that read nothing ends failed");
  assert.equal(run.progress.reason, "the CRM answered that a list is not there");
  for (const l of lines)
    assert.ok(!/Ines|Vandaal|Quillon|Ysolde|@example/.test(l), `no name or e-mail in a log line: ${l}`);
});

test("a page that names a person twice is written, with what it said last, and the copy goes on", async () => {
  const twice = { ...PEOPLE[0], id: "twice" };
  const { connector } = createFixtureCrm({
    people: [twice, PEOPLE[1], { ...twice, name: "Ines Vandaal-Oost" }],
    pageSize: 50
  });
  const copy = createContractCopy({ db, name: "twice", connector, log: () => {} });
  await copy.start({ kind: "manual" });
  await copy.idle();
  const { state, progress } = await lastRun();
  assert.equal(state, "done");
  assert.deepEqual([progress.objects.people.read, progress.objects.people.written], [3, 2]);
  assert.equal((await people()).find(p => p.id === "candidate:s2-twice")?.lastName, "Vandaal-Oost");
  await db.query("delete from crm_person where raw_list ->> 'connector' = 'twice'");
});

test("the seeded sample and a copy over the sample connector are one line each: the counts stay, no line is marked removed", async () => {
  const name = `${NAME}_seed`;
  await admin(`drop database if exists ${name} with (force)`);
  await admin(`create database ${name}`);
  const one = createDatabase({ connectionString: at(name), applicationName: "contract-copy-test-seed" });
  const raw = new pg.Client({ connectionString: at(name) });
  try {
    await applyDatabaseSteps({ connectionString: at(name) });
    await raw.connect();
    assert.ok((await seedSample(raw)).wrote > 0, "the seed writes on an empty database");
    const counts = async () =>
      (
        await raw.query(`select (select count(*)::int from crm_company) as clients, (select count(*)::int from crm_person) as people,
      (select count(*)::int from crm_opportunity) as needs, (select count(*)::int from crm_company where removed_at is not null) + (select count(*)::int from crm_person where removed_at is not null)
      + (select count(*)::int from crm_opportunity where removed_at is not null) as removed`)
      ).rows[0];
    const seeded = await counts();
    assert.ok(
      seeded.clients > 0 && seeded.people > 0 && seeded.needs > 0,
      `the seed writes clients, people and open requests: ${JSON.stringify(seeded)}`
    );
    const copy = createContractCopy({ db: one, name: SAMPLE_CRM, connector: createSample(), log: () => {} });
    await copy.start({ kind: "manual" });
    await copy.idle();
    const run = (await raw.query("select state, progress from crm_sync_run order by started_at desc limit 1")).rows[0];
    assert.equal(run.state, "done");
    assert.deepEqual(await counts(), seeded, "after Copy now: the same counts and no line marked removed");
  } finally {
    await raw.end().catch(() => {});
    await one.close();
    await admin(`drop database if exists ${name} with (force)`);
  }
});

test("stop and resume: the run resumes at the connector's cursor", async () => {
  const fx = createFixtureCrm({ people: PEOPLE, pageSize: 1 });
  const copy = createContractCopy({ db, name: "fixture", connector: fx.connector, log: () => {} });
  const s = await copy.start({ kind: "manual", autorun: false });
  assert.ok(s.started);
  await copy.runLoop(s.id, { maxSteps: 2 });
  await copy.stop();
  assert.equal((await lastRun()).state, "stopped");
  const again = await copy.start({ kind: "manual" });
  assert.ok(again.started);
  assert.equal(again.id, s.id, "the same run");
  await copy.idle();
  const run = await lastRun();
  assert.equal(run.state, "done");
  assert.equal(run.progress.objects.people.read, 3, "each page read once");
});

/** The lines marked removed, of the three tables. */
const removedLines = async () =>
  (
    await db.query(`select (select count(*)::int from crm_person where removed_at is not null) as people,
      (select count(*)::int from crm_company where removed_at is not null) as clients,
      (select count(*)::int from crm_opportunity where removed_at is not null) as needs`)
  ).rows[0];
const runOf = async (id: string) => {
  const {
    rows
  }: import("../db/database.ts").Rows<{
    state: string;
    cursor: import("./contract-copy.ts").Cursor;
    progress: import("./contract-copy.ts").Progress;
  }> = await db.query("select state, cursor, progress from crm_sync_run where id = $1", [id]);
  return rows[0];
};
const notFound = async () => {
  throw Object.assign(new Error("x"), { code: "not-found" });
};
const notConnected = async () => {
  throw Object.assign(new Error("x"), { code: "not-connected" });
};

test("a CRM that loses its key half-way stops the run at its place, marks nobody removed, and the next start goes on from there", async () => {
  const fx = createFixtureCrm({ people: PEOPLE, pageSize: 2 });
  const said: string[] = [];
  const log = (l: string) => said.push(l);
  const whole = createContractCopy({ db, name: "fixture", connector: fx.connector, log });
  await whole.start({ kind: "manual" });
  await whole.idle();
  assert.equal((await lastRun()).state, "done");
  const before = await removedLines();

  let lost = true;
  const connector: typeof fx.connector = {
    ...fx.connector,
    listClients: input => (lost ? notConnected() : fx.connector.listClients(input))
  };
  const copy = createContractCopy({ db, name: "fixture", connector, log });
  const first = await copy.start({ kind: "manual" });
  assert.ok(first.started);
  await copy.idle();
  const stopped = await runOf(first.id);
  assert.equal(stopped.state, "stopped");
  assert.deepEqual(stopped.cursor, { object: "clients", after: null, pages: 0 }, "its place is kept");
  assert.equal(stopped.progress.objects.people.read, 3, "both pages of people were read");
  assert.deepEqual([stopped.progress.objects.clients.failed, stopped.progress.objects.needs.failed], [0, 0]);
  assert.deepEqual(
    [stopped.progress.lastCode, stopped.progress.reason],
    ["not-connected", "the CRM is waiting for its key"]
  );
  assert.deepEqual(await removedLines(), before, "nobody is marked removed");

  lost = false;
  const again = await copy.start({ kind: "manual" });
  assert.ok(again.started);
  assert.equal(again.id, first.id, "the same run");
  await copy.idle();
  const done = await runOf(first.id);
  assert.equal(done.state, "done");
  assert.deepEqual(
    [done.progress.objects.people.read, done.progress.objects.clients.read],
    [3, 2],
    "the people are not read again"
  );
  assert.deepEqual([done.progress.lastCode, done.progress.reason], [undefined, undefined], "the old reason is gone");
  assert.deepEqual(await removedLines(), before);
  for (const l of said)
    assert.ok(!/Ines|Vandaal|Quillon|Feltrane|@example/.test(l), `no name or e-mail in a log line: ${l}`);
});

test("a run a restart left behind is taken up at its place by the next start; one that still runs, or of another CRM, is not", async () => {
  const fx = createFixtureCrm({ people: PEOPLE, pageSize: 1 });
  const engine = (name: string) => createContractCopy({ db, name, connector: fx.connector, log: () => {} });
  const leftBehind = async () => {
    const copy = engine("fixture");
    const s = await copy.start({ kind: "manual", autorun: false });
    assert.ok(s.started);
    await copy.runLoop(s.id, { maxSteps: 2 });
    return s.id;
  };
  const makeStale = (id: string) =>
    db.query("update crm_sync_run set heartbeat_at = now() - interval '10 minutes' where id = $1", [id]);

  const id = await leftBehind();
  const restarted = engine("fixture");
  assert.deepEqual(await restarted.start({ kind: "manual" }), { started: false, reason: "already-running" });
  await makeStale(id);
  assert.deepEqual(await restarted.start({ kind: "manual" }), { started: true, id });
  await restarted.idle();
  const run = await runOf(id);
  assert.deepEqual([run.state, run.progress.objects.people.read], ["done", 3], "each page read once");

  const foreign = await leftBehind();
  await makeStale(foreign);
  const other = engine("another");
  const own = await other.start({ kind: "manual", autorun: false });
  assert.ok(own.started);
  assert.notEqual(own.id, foreign, "the place in one CRM says nothing about another");
  assert.equal((await runOf(foreign)).state, "stopped");
  assert.deepEqual((await runOf(own.id)).cursor, { object: "people", after: null, pages: 0 });
  await other.stop();
});

test("a person's past jobs, and a request with no client and its owner, are on the pages that read the copy", async () => {
  await emptied();
  const jobs = [
    { title: "Site lead", company: "Ostrelle", from: "2022-03-01", to: null },
    { title: "Planner", company: "Brivane", from: "2018-01-01", to: "2022-02-01" }
  ];
  const fx = createFixtureCrm({ people: [{ ...PEOPLE[0], positions: jobs }] });
  const { items } = await fx.connector.listNeeds({ state: "open" });
  const connector = {
    ...fx.connector,
    listNeeds: async () => ({ items: [items[0], { ...items[0], id: "need-9", client: null }], next: null })
  };
  const copy = createContractCopy({ db, name: "fixture", connector, log: () => {} });
  await copy.start({ kind: "first" });
  await copy.idle();

  const read = await readPerson(db, "candidate:f1");
  assert.deepEqual(
    read?.person.positions.map(p => [p.title, p.company, p.from, p.to]),
    jobs.map(j => [j.title, j.company, j.from, j.to])
  );
  const { requests, total } = await readOpenRequests(db, parseOpenRequests({ open: true }));
  assert.equal(total, 2);
  assert.deepEqual(requests.map(r => [r.id, r.client?.name ?? null, r.manager?.name]).sort(), [
    ["opportunity:need-1", "Brivane", "Ysolde Vantreck"],
    ["opportunity:need-9", null, "Ysolde Vantreck"]
  ]);
  assert.equal((await readOneRequest(db, "need-9"))?.request.client, null);
});

test("a person's history is asked of the CRM when a page opens them: no CRM gives it in its lists; a refusal is told, never an empty history", async () => {
  await emptied();
  const fx = createFixtureCrm({ people: PEOPLE });
  const asked: string[] = [];
  let answer: () => Promise<{ at: string; kind: string; text: string }[]> = async () => [
    { at: "2026-11-02T09:00:00Z", kind: "note", text: "<p>Called &amp; free in January</p>" },
    { at: "2026-12-01T09:00:00Z", kind: "site_visit", text: "" }
  ];
  const connector = {
    ...fx.connector,
    getPerson: async ({ id }: { id: string }) => {
      asked.push(id);
      return { ...PEOPLE[0], history: await answer() };
    }
  };
  const crm = { name: "fixture", connector: async () => connector };
  try {
    wireCrmSyncConnector(async () => crm);
    const engine = engineFor(db, { crm });
    await engine.start({ kind: "first" });
    await engine.idle();
    const read = await readPerson(db, "candidate:f1");
    assert.deepEqual([read?.historyIn, read?.history], ["crm", []]);
    assert.deepEqual(asked, [], "the copy asks no person one by one");

    const got = await readLiveHistory(db, "candidate:f1");
    assert.deepEqual(asked, ["f1"]);
    assert.deepEqual(
      got?.history?.map(h => [h.type.label, h.at, h.text]),
      [
        ["Site visit", "2026-12-01T09:00:00Z", null],
        ["Note", "2026-11-02T09:00:00Z", "Called & free in January"]
      ]
    );
    assert.equal(await readLiveHistory(db, "candidate:nobody"), null);

    answer = async () => {
      throw new ConnectorError("rate-limited", "the CRM asks to wait");
    };
    assert.match((await readLiveHistory(db, "candidate:f1"))?.reason ?? "", /did not give .*asks to wait/);
    answer = () => new Promise(() => {});
    assert.match((await readLiveHistory(db, "candidate:f1", 20))?.reason ?? "", /no answer in time/);
    wireCrmSyncConnector(async () => ({ ...crm, name: "another" }));
    assert.match((await readLiveHistory(db, "candidate:f1"))?.reason ?? "", /no longer connected/);
    await db.query(`update crm_person set raw_list = raw_list || '{"connector":"@file"}' where id = 'candidate:f2'`);
    assert.equal(await readLiveHistory(db, "candidate:f2"), null, "someone of a file came from no CRM");
    await db.query("update crm_person set removed_at = now(), erased_at = now() where id = 'candidate:f1'");
    assert.equal(await readLiveHistory(db, "candidate:f1"), null, "erased: the CRM is not asked for them again");
  } finally {
    wireCrmSyncConnector(null);
  }
});

test("a CRM that names the kind in its ids (candidate:12, company:5, opportunity:7) is copied under the ids the pages open", async () => {
  await emptied();
  const fx = createFixtureCrm({ people: PEOPLE });
  const asked: string[] = [];
  const connector = {
    ...fx.connector,
    listPeople: async () => ({ items: [{ ...PEOPLE[0], id: "candidate:12" }], next: null }),
    listClients: async () => ({ items: [{ id: "company:5", name: "Brivane", site: null, own: false }], next: null }),
    listNeeds: async () => ({
      items: [
        {
          id: "opportunity:7",
          title: "Planner",
          client: { id: "company:5", name: "Brivane" },
          state: "open" as const,
          openedOn: null,
          owner: null,
          description: null
        }
      ],
      next: null
    }),
    getPerson: async ({ id }: { id: string }) => {
      asked.push(id);
      return { ...PEOPLE[0], id };
    }
  };
  const crm = { name: "fixture", connector: async () => connector };
  try {
    wireCrmSyncConnector(async () => crm);
    const copy = createContractCopy({ db, name: "fixture", connector, log: () => {} });
    await copy.start({ kind: "first" });
    await copy.idle();
    assert.equal((await readPerson(db, "candidate:12"))?.person.name, "Ines Vandaal");
    const { requests } = await readOpenRequests(db, parseOpenRequests({ open: true }));
    assert.deepEqual(
      requests.map(r => [r.id, r.client?.id]),
      [["opportunity:7", "company:5"]]
    );
    assert.deepEqual((await readLiveHistory(db, "candidate:12"))?.history, []);
    assert.deepEqual(asked, ["candidate:12"], "the CRM is asked with its own id");
  } finally {
    wireCrmSyncConnector(null);
  }
});

test("a run a restart left behind is not gone on with once another key was typed: its place is in the other account", async () => {
  await emptied();
  const asked: (string | undefined)[] = [];
  const fx = createFixtureCrm({ people: PEOPLE, pageSize: 1 });
  const listPeople: typeof fx.connector.listPeople = async input => {
    asked.push(input.after);
    return fx.connector.listPeople(input);
  };
  let typed: string | null = null;
  const copy = createContractCopy({
    db,
    name: "fixture",
    connector: { ...fx.connector, listPeople },
    log: () => {},
    keyTypedAt: async () => typed
  });
  const leftBehind = async () => {
    const s = await copy.start({ kind: "manual", autorun: false });
    assert.ok(s.started);
    await copy.runLoop(s.id, { maxSteps: 1 });
    await db.query("update crm_sync_run set heartbeat_at = now() - interval '10 minutes' where id = $1", [s.id]);
    return s.id;
  };
  const minutesAgo = (n: number) => new Date(Date.now() - n * 60_000).toISOString();

  typed = minutesAgo(11);
  const same = await leftBehind();
  assert.equal((await copy.tick({ autorun: false })).resumed, same, "the key is the one the run began with");
  await copy.stop();

  typed = null;
  await emptied();
  for (const again of [() => copy.tick(), () => copy.start({ kind: "manual" })]) {
    const id = await leftBehind();
    typed = minutesAgo(9);
    asked.length = 0;
    await again();
    await copy.idle();
    const run = await runOf(id);
    assert.deepEqual([run.state, run.progress.objects.people.read], ["stopped", 1]);
    typed = null;
    await emptied();
  }
  assert.deepEqual(asked, [undefined, "1", "2"], "Copy now reads the new account from its first page");
});

const emptied = () =>
  db.query("truncate crm_person, crm_company, crm_opportunity, crm_contact, crm_sync_run, crm_sync_error");
/** A copy left at its second page of people, as a stop leaves it. */
async function stoppedHalfWay(copy: ReturnType<typeof createContractCopy>) {
  const s = await copy.start({ kind: "manual", autorun: false });
  assert.ok(s.started);
  await copy.runLoop(s.id, { maxSteps: 1 });
  await copy.stop();
  return s.id;
}

test("the CRM, or its key, changes during a copy: the copy ends, and no page of the other one is written", async () => {
  await emptied();
  const one = createFixtureCrm({ people: PEOPLE, pageSize: 1 }),
    two = createFixtureCrm({ people: PEOPLE.map(p => ({ ...p, name: "Osmund Tarrowby" })), pageSize: 1 });
  let inUse = one.connector;
  const said: string[] = [];
  const listPeople: typeof inUse.listPeople = async input => {
    const page = await one.connector.listPeople(input);
    if (input.after) inUse = two.connector;
    return page;
  };
  inUse = { ...one.connector, listPeople };
  const copy = createContractCopy({ db, name: "fixture", connector: () => inUse, log: l => said.push(l) });
  const s = await copy.start({ kind: "manual" });
  assert.ok(s.started);
  await copy.idle();
  const run = await runOf(s.id);
  assert.deepEqual([run.state, run.progress.error, run.progress.objects.people.read], ["failed", "changed", 2]);
  assert.deepEqual(
    (await people()).map(p => p.firstName),
    ["Ines", "Quillon"],
    "the page read before the change is kept, the next one is not"
  );
  assert.ok(said.includes("[crm-copy] run: changed"));
  const again = await copy.start({ kind: "manual" });
  assert.ok(again.started);
  assert.notEqual(again.id, s.id, "it is never gone on with");
  await copy.idle();
});

/** A fixture CRM with two groups, "a" of the first two people and "b" of the last, one person a page. */
function groupedCrm() {
  const fx = createFixtureCrm({ people: PEOPLE, pageSize: 1 }),
    asked: (string | undefined)[] = [],
    groups = new Map([
      ["a", PEOPLE.slice(0, 2)],
      ["b", PEOPLE.slice(2)]
    ]);
  const chosen: { group: { id: string; label: string } | null } = { group: null };
  const listPeople: typeof fx.connector.listPeople = async input => {
    asked.push(input.group);
    if (!input.group) return fx.connector.listPeople(input);
    const people = groups.get(input.group);
    return people ? createFixtureCrm({ people, pageSize: 1 }).connector.listPeople(input) : notFound();
  };
  const connector = { ...fx.connector, listPeople };
  const copy = createContractCopy({ db, name: "fixture", connector, log: () => {}, group: async () => chosen.group });
  return { copy, asked, chosen, groups, connector };
}
const GROUP_A = { id: "a", label: "Candidates" },
  GROUP_B = { id: "b", label: "Newsletter" };

test("a run reads the group it began with; a stopped or running one of another group gives way to the next start", async () => {
  await emptied();
  const { copy, asked, chosen } = groupedCrm();
  chosen.group = GROUP_A;
  const first = await copy.start({ kind: "manual", autorun: false });
  assert.ok(first.started);
  await copy.runLoop(first.id, { maxSteps: 1 });
  chosen.group = GROUP_B;
  await copy.runLoop(first.id, { maxSteps: 1 });
  assert.deepEqual(asked, ["a", "a"]);

  const second = await copy.start({ kind: "manual", autorun: false });
  assert.ok(second.started);
  assert.notEqual(second.id, first.id, "the one that still ran read other people");
  assert.equal((await runOf(first.id)).state, "stopped");
  await copy.stop();

  chosen.group = null;
  const third = await copy.start({ kind: "manual" });
  assert.ok(third.started);
  assert.notEqual(third.id, second.id, "a place in a group says nothing of everybody");
  await copy.idle();
  const { state, progress } = await runOf(third.id);
  assert.deepEqual([state, progress.group, progress.objects.people.read], ["done", null, 3]);

  chosen.group = GROUP_A;
  const paused = await stoppedHalfWay(copy);
  await db.query(
    `update crm_sync_run set progress = progress || '{"retryAt":"2020-01-01T00:00:00Z"}'::jsonb where id = $1`,
    [paused]
  );
  chosen.group = GROUP_B;
  assert.equal((await copy.tick()).resumed, null, "nor does the schedule go on with it");
  assert.equal((await runOf(paused)).progress.retryAt, undefined, "and the screens do not say that it will");
});

test("a group that is gone from the CRM ends the copy: nobody is removed, nothing else is asked", async () => {
  await emptied();
  const { copy, chosen, groups, connector } = groupedCrm();
  chosen.group = GROUP_A;
  await copy.start({ kind: "manual" });
  await copy.idle();
  const before = await people();
  assert.equal(before.length, 2);

  groups.delete("a");
  connector.listClients = async () => assert.fail("the clients were asked");
  await copy.start({ kind: "manual" });
  await copy.idle();
  const run = await lastRun();
  assert.deepEqual([run.state, run.progress.error, run.progress.group], ["failed", "group-gone", GROUP_A]);
  assert.deepEqual(await people(), before);
});

test("a copy that stopped 20 hours ago or more starts again from the first page; one stopped later goes on", async () => {
  await emptied();
  const fx = createFixtureCrm({ people: PEOPLE, pageSize: 1 });
  const copy = createContractCopy({ db, name: "fixture", connector: fx.connector, log: () => {} });
  const endedAgo = (id: string, ago: string) =>
    db.query("update crm_sync_run set ended_at = now() - $2::interval where id = $1", [id, ago]);
  const id = await stoppedHalfWay(copy);
  await endedAgo(id, "19 hours 59 minutes");
  const sameDay = await copy.start({ kind: "manual", autorun: false });
  assert.deepEqual(sameDay, { started: true, id });
  await copy.stop();
  await endedAgo(id, "20 hours");
  const later = await copy.start({ kind: "manual", autorun: false });
  assert.ok(later.started);
  assert.notEqual(later.id, id);

  await db.query("update crm_sync_run set heartbeat_at = now() - interval '21 days' where id = $1", [later.id]);
  assert.deepEqual(await copy.tick(), { resumed: null, started: null }, "a server that was off for three weeks");
  assert.equal((await runOf(later.id)).state, "stopped");
  const fresh = await copy.start({ kind: "manual", autorun: false });
  assert.ok(fresh.started);
  assert.notEqual(fresh.id, later.id);
  await copy.stop();
});

/** A fixture CRM whose first page of people answers when it is told to. */
function slowCrm() {
  const fx = createFixtureCrm({ people: PEOPLE, pageSize: 50 });
  let answer = () => {},
    asked = () => {};
  const waiting = new Promise<void>(res => {
    answer = res;
  });
  const reached = new Promise<void>(res => {
    asked = res;
  });
  const listPeople: typeof fx.connector.listPeople = async input => {
    asked();
    await waiting;
    return fx.connector.listPeople(input);
  };
  return { connector: { ...fx.connector, listPeople }, reached, answer };
}
const until = async (ok: () => Promise<boolean>) => {
  for (let i = 0; i < 400; i++) {
    if (await ok()) return;
    await new Promise(res => setImmediate(res));
  }
  assert.fail("it did not come");
};

test("a page of 90 seconds is not taken for a dead copy", async t => {
  await emptied();
  mock.timers.enable({ apis: ["setInterval"] });
  t.after(() => mock.timers.reset());
  const slow = slowCrm();
  const engine = () => createContractCopy({ db, name: "fixture", connector: slow.connector, log: () => {} });
  const copy = engine();
  const s = await copy.start({ kind: "manual" });
  assert.ok(s.started);
  await slow.reached;
  await db.query("update crm_sync_run set heartbeat_at = now() - interval '90 seconds' where id = $1", [s.id]);
  mock.timers.tick(15_000);
  await until(async () => {
    const { rows }: import("../db/database.ts").Rows<{ ok: boolean }> = await db.query(
      "select heartbeat_at > now() - interval '30 seconds' as ok from crm_sync_run"
    );
    return rows[0].ok;
  });
  assert.deepEqual(await engine().tick(), { resumed: null, started: null }, "another process leaves it alone");
  slow.answer();
  await copy.idle();
  assert.equal((await runOf(s.id)).state, "done");
});

test("a CRM that never answers a page counts as unavailable: it does not hold the only copy for ever", async () => {
  await emptied();
  const never = slowCrm();
  const copy = createContractCopy({
    db,
    name: "fixture",
    connector: never.connector,
    pageLimitMs: 20,
    sleep: async () => {},
    log: () => {}
  });
  const s = await copy.start({ kind: "manual" });
  assert.ok(s.started);
  await copy.idle();
  const { state, progress } = await runOf(s.id);
  assert.deepEqual([state, progress.lastCode], ["stopped", "unavailable"]);
});

test("two loops on one run: one wins, and no page is counted twice", async () => {
  await emptied();
  const slow = slowCrm();
  const engine = () => createContractCopy({ db, name: "fixture", connector: slow.connector, log: () => {} });
  const one = engine(),
    two = engine();
  const s = await one.start({ kind: "manual", autorun: false });
  assert.ok(s.started);
  const loops = [one.runLoop(s.id), two.runLoop(s.id)];
  /* both have read the same place before either page comes */
  await slow.reached;
  await new Promise(res => setTimeout(res, 50));
  slow.answer();
  const ends = (await Promise.all(loops)).map(l => l.state).sort();
  assert.deepEqual(ends, ["done", "stopped"]);
  const run = await runOf(s.id);
  assert.deepEqual([run.state, run.progress.objects.people.read], ["done", 3]);
});

test("an e-mail opt-out stays when the CRM stops saying it, leaves when it says no, and never becomes a do not contact", async () => {
  const fx = createFixtureCrm({ people: PEOPLE });
  const copy = createContractCopy({ db, name: "marks", connector: fx.connector, log: () => {} });
  /** each person's marks after a copy where the CRM says this of all three */
  const after = async (said: { noEmail?: boolean | null; noCalls?: boolean | null }) => {
    fx.held.people = PEOPLE.map(p => ({ ...p, id: `m-${p.id}`, ...said }));
    await copy.start({ kind: "manual" });
    await copy.idle();
    const { rows } = await db.query(
      "select no_email, no_calls, do_not_contact from crm_person where raw_list ->> 'connector' = 'marks'"
    );
    assert.equal(rows.length, 3);
    assert.equal(new Set(rows.map(r => JSON.stringify(r))).size, 1, "the same for the three");
    return Object.values(rows[0]);
  };
  assert.deepEqual(await after({}), [null, null, false], "a connector that has neither field");
  assert.deepEqual(await after({ noEmail: true, noCalls: true }), [true, true, false]);
  assert.deepEqual(await after({ noEmail: null, noCalls: null }), [true, true, false], "hidden for a night");
  assert.deepEqual(await after({}), [true, true, false], "not read any more");
  assert.deepEqual(await after({ noEmail: false, noCalls: false }), [false, false, false], "taken back in the CRM");
  await db.query("delete from crm_person where raw_list ->> 'connector' = 'marks'");
});

test("the LinkedIn address and the do not contact of the CRM: what it empties or takes back goes, what it stops saying stays", async () => {
  const fx = createFixtureCrm({ people: PEOPLE });
  const copy = createContractCopy({ db, name: "address", connector: fx.connector, log: () => {} });
  const after = async (said: { linkedin?: string | null; doNotContact?: boolean | null }) => {
    fx.held.people = [{ ...PEOPLE[0], id: "a-1", ...said }];
    await copy.start({ kind: "manual" });
    await copy.idle();
    const { rows } = await db.query(
      "select linkedin_url, do_not_contact from crm_person where raw_list ->> 'connector' = 'address'"
    );
    return Object.values(rows[0]);
  };
  const address = "https://www.linkedin.com/in/inv-ines-vandaal";
  assert.deepEqual(await after({}), [null, false], "a connector that has neither field");
  assert.deepEqual(await after({ linkedin: address, doNotContact: true }), [address, true]);
  assert.deepEqual(await after({ doNotContact: null }), [address, true], "hidden for a night");
  assert.deepEqual(await after({ linkedin: null, doNotContact: false }), [null, false], "emptied, and taken back");
  assert.deepEqual(await after({ linkedin: "be.linkedin.com/in/Inv-Ines-Vandaal/" }), [
    "https://be.linkedin.com/in/Inv-Ines-Vandaal/",
    false
  ]);
  assert.deepEqual(
    await after({ linkedin: "https://www.linkedin.com/company/invented" }),
    [null, false],
    "a company's page is nobody's address"
  );
  assert.deepEqual(await after({ linkedin: "see linkedin.com/in/inv-ines-vandaal" }), [null, false], "nor is a note");
  await db.query("delete from crm_person where raw_list ->> 'connector' = 'address'");
});

test("the built-in copy leaves a connector's run alone, and each engine answers its own runs and lines", async () => {
  await emptied();
  const fx = createFixtureCrm({ people: PEOPLE, pageSize: 1 });
  const engine = (name: string) => createContractCopy({ db, name, connector: fx.connector, log: () => {} });
  const builtIn = createSyncEngine({ db, execute: async () => ({}), log: () => {} });
  const mine = engine("fixture");
  const id = await stoppedHalfWay(mine);
  const own = await builtIn.start({ kind: "manual", autorun: false });
  assert.ok(own.started);
  assert.notEqual(own.id, id);
  assert.equal((await runOf(id)).state, "stopped");
  assert.deepEqual([(await builtIn.status()).run?.id, (await builtIn.status()).last], [own.id, null]);
  const status = await mine.status();
  assert.deepEqual([status.run, status.last?.id, status.counts.people], [null, id, 1]);
  await builtIn.stop();

  const left = await mine.start({ kind: "manual", autorun: false });
  assert.ok(left.started);
  await db.query("update crm_sync_run set heartbeat_at = now() - interval '10 minutes' where id = $1", [left.id]);
  assert.deepEqual(await builtIn.tick(), { resumed: null, started: null });
  assert.equal((await runOf(left.id)).state, "running", "taken up by nobody else");
  assert.ok((await builtIn.start({ kind: "manual", autorun: false })).started, "one left behind bars nobody's way");
  await builtIn.stop();

  const none = await engine("another").status();
  assert.deepEqual([none.run, none.last, none.counts], [null, null, { people: 0, clients: 0, needs: 0 }]);
});
