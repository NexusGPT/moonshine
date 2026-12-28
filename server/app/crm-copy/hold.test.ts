/* Who a copy removes when a list of the CRM is suddenly shorter, or empty (contract-copy.ts closeList), and what an administrator's
   press removes then (hold.ts). Invented data only.
   Makes a scratch database on the server DATABASE_URL names, and drops it at the end.
   Run: DATABASE_URL=... node --test server/app/crm-copy/hold.test.ts */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { after, before, beforeEach, test } from "node:test";
import pg from "pg";
import { createDatabase } from "../db/index.ts";
import { testDatabaseUrl } from "../db/test-server.ts";
import type { Rows } from "../db/database.ts";
import { up as applyDatabaseSteps } from "../migrations/runner.ts";
import { type CopyObject, type CrmLists, createContractCopy, waits } from "./contract-copy.ts";
import { heldNames, holdOf, removeHeld } from "./hold.ts";
import { readStatus } from "./read/status.ts";
import { COPY_TABLES } from "./schema.ts";

const NAME = `ms_scratch_hold_t${process.pid}_${randomBytes(3).toString("hex")}`;
const admin = new pg.Client({ connectionString: testDatabaseUrl("postgres") });
const db = createDatabase({ connectionString: testDatabaseUrl(NAME) });
const CRM = "invented";

before(async () => {
  assert.ok(process.env.DATABASE_URL, "DATABASE_URL is not set: this test needs the local Postgres");
  await admin.connect();
  await admin.query(`create database ${NAME}`);
  await applyDatabaseSteps({ connectionString: testDatabaseUrl(NAME) });
});
after(async () => {
  await db.close();
  await admin.query(`drop database if exists ${NAME} with (force)`);
  await admin.end();
});
beforeEach(async () => {
  await db.query(`truncate ${COPY_TABLES.join(", ")}`);
});

const upTo = <T>(n: number, one: (i: number) => T) => Array.from({ length: n }, (_, i) => one(i + 1));
const person = (i: number) => ({
  id: `p${i}`,
  name: `Ada Invented-${String(i).padStart(4, "0")}`,
  headline: null,
  email: null,
  location: null,
  skills: [],
  positions: [],
  history: []
});
const client = (i: number) => ({ id: `c${i}`, name: `Client ${String(i).padStart(4, "0")}`, site: null, own: false });
const need = (i: number) => ({
  id: `n${i}`,
  title: `Request ${i}`,
  client: null,
  state: "open",
  openedOn: null,
  owner: null,
  description: null
});
type Lists = { people?: unknown[]; clients?: unknown[]; needs?: unknown[] };
/** One whole copy of a CRM that lists these. group: the people are those of this group, chosen by the agency. */
async function copied({ people = [], clients = [], needs = [] }: Lists, name = CRM, group: string | null = null) {
  const list = (all: unknown[]) => async (input: { after?: string }) => {
    const from = Number(input.after ?? 0),
      to = from + 100;
    return { items: all.slice(from, to), next: to < all.length ? String(to) : null };
  };
  const connector: CrmLists = { listPeople: list(people), listClients: list(clients), listNeeds: list(needs) };
  const copy = createContractCopy({
    db,
    name,
    connector,
    log: () => {},
    sleep: async () => {},
    group: async () => group
  });
  assert.ok((await copy.start({ kind: "manual" })).started);
  await copy.idle();
  assert.equal((await copy.status()).last?.state, "done");
}
const TABLES: { [list in CopyObject]: string } = {
  people: "crm_person",
  clients: "crm_company",
  needs: "crm_opportunity"
};
/** The lines of one list: listed, on hold, removed. */
async function lines(object: CopyObject) {
  const missing = object === "needs" ? "null::timestamptz" : "missing_since";
  const { rows }: Rows<{ live: number; held: number; gone: number }> = await db.query(
    `select count(*) filter (where removed_at is null)::int as live,
       count(*) filter (where removed_at is null and ${missing} is not null)::int as held,
       count(*) filter (where removed_at is not null)::int as gone from ${TABLES[object]}`
  );
  return [rows[0].live, rows[0].held, rows[0].gone];
}

test("a list waits above one in five and from ten on", () => {
  for (const [from, to, held] of [
    [100, 80, false],
    [100, 79, true],
    [50, 41, false],
    [50, 40, false],
    [49, 39, true],
    [12, 3, false],
    [12, 2, true],
    [248, 3, true]
  ] as const)
    assert.equal(waits(from - to, from), held, `${from} to ${to}`);
});

for (const object of ["people", "clients"] as const) {
  const one: (i: number) => unknown = object === "people" ? person : client;
  test(`${object}: a list a fifth shorter removes, one shorter still removes nobody, and new arrivals do not hide it`, async () => {
    await copied({ [object]: upTo(100, one) });
    await copied({ [object]: upTo(80, one) });
    assert.deepEqual(await lines(object), [80, 0, 20]);

    await copied({ [object]: upTo(100, one) });
    await copied({ [object]: upTo(79, one) });
    assert.deepEqual(await lines(object), [100, 21, 0]);

    const others = upTo(500, i => one(i + 1000));
    await copied({ [object]: [...upTo(79, one), ...others] });
    assert.deepEqual(await lines(object), [600, 21, 0]);
  });
}

test("people and clients are judged each on its own", async () => {
  await copied({ people: upTo(100, person), clients: upTo(50, client) });
  await copied({ people: upTo(3, person), clients: upTo(41, client) });
  assert.deepEqual(
    [await lines("people"), await lines("clients")],
    [
      [100, 97, 0],
      [41, 0, 9]
    ]
  );
});

test("a list back to normal clears the hold; one that gives most back keeps the rest on hold, and removes nobody", async () => {
  const all = upTo(248, person);
  await copied({ people: all });
  await copied({ people: all.slice(0, 3) });
  assert.deepEqual(await lines("people"), [248, 245, 0]);
  await copied({ people: all.slice(0, 203) });
  assert.deepEqual(await lines("people"), [248, 45, 0], "45 is under the limit, and nobody pressed");
  await copied({ people: all.slice(0, 200) });
  assert.deepEqual(await lines("people"), [245, 45, 3], "three more go, as on any day");
  await copied({ people: all });
  assert.deepEqual(await lines("people"), [248, 0, 0]);
});

test("an empty list of people or clients removes nobody; the last open request may close, so an empty list of those is an answer", async () => {
  await copied({ people: upTo(12, person), clients: upTo(4, client), needs: upTo(30, need) });
  await copied({});
  assert.deepEqual(await lines("people"), [12, 0, 0]);
  assert.deepEqual(await lines("clients"), [4, 0, 0]);
  assert.deepEqual(await lines("needs"), [0, 0, 30]);
  assert.deepEqual(await holdOf(db, CRM), { empty: { people: 12, clients: 4 } }, "nothing is said of the requests");
});

test("another CRM's lines do not count: a short list of this one waits, however many the former CRM had", async () => {
  await copied({ people: upTo(100, i => person(i + 5000)) }, "another");
  await copied({ people: upTo(12, person) });
  assert.deepEqual(
    await lines("people"),
    [12, 0, 100],
    "the former CRM's people leave with the new one's list, as before"
  );
  await copied({ people: upTo(1, person) });
  assert.deepEqual(await lines("people"), [12, 11, 100]);
});

test("a person whose record could not be read is still listed; when even its number could not be, nobody is judged", async () => {
  const all = upTo(12, person);
  await copied({ people: all, clients: upTo(2, client), needs: upTo(2, need) });
  const wrong = <T extends object>(line: T) => ({ ...line, name: 7, title: 7 });
  await copied({
    people: [...all.slice(0, 10), wrong(person(11))],
    clients: [client(1), wrong(client(2))],
    needs: [need(1), wrong(need(2))]
  });
  assert.deepEqual(
    [await lines("people"), await lines("clients"), await lines("needs")],
    [
      [11, 0, 1],
      [2, 0, 0],
      [2, 0, 0]
    ],
    "only who was not listed at all goes"
  );
  await copied({ people: [wrong(person(12)), ...all.slice(0, 11)] });
  assert.deepEqual(await lines("people"), [12, 0, 0], "one that is listed again comes back, read or not");
  await copied({ people: [...all.slice(0, 10), { ...person(11), id: 11 }] });
  assert.deepEqual(await lines("people"), [12, 0, 0]);
});

test("the question: how many, and three names at most, people first, then clients, by the alphabet", async () => {
  const people = upTo(14, person),
    clients = upTo(12, client);
  await copied({ people: people.toReversed(), clients: clients.toReversed() });
  assert.deepEqual(await holdOf(db, CRM), {});
  await copied({ people: people.slice(12), clients: clients.slice(0, 1) });
  assert.deepEqual(await holdOf(db, CRM), { hold: { people: 12, clients: 11 } });
  const asked = await heldNames(db, CRM);
  assert.deepEqual(
    [asked.people, asked.clients, asked.names],
    [12, 11, ["Ada Invented-0001", "Ada Invented-0002", "Ada Invented-0003"]]
  );
  await copied({ people: people.slice(2), clients: clients.slice(0, 1) });
  await copied({ people, clients: clients.slice(0, 1) });
  assert.deepEqual((await heldNames(db, CRM)).names, ["Client 0002", "Client 0003", "Client 0004"]);
});

test("Remove them takes exactly the people its question counted, and People counts the others at once", async () => {
  await copied({ people: upTo(30, person), clients: upTo(12, client) });
  await copied({ people: upTo(3, person), clients: upTo(1, client) });
  assert.equal((await readStatus(db)).counts.candidate, 30);
  const { token } = await heldNames(db, CRM);
  assert.deepEqual(await removeHeld(db, CRM, token), { kind: "removed", people: 27, clients: 11 });
  assert.deepEqual(
    [await lines("people"), await lines("clients")],
    [
      [3, 0, 27],
      [1, 0, 11]
    ]
  );
  assert.equal((await readStatus(db)).counts.candidate, 3);
  assert.deepEqual(await holdOf(db, CRM), {});
  const none = await heldNames(db, CRM);
  assert.deepEqual(await removeHeld(db, CRM, none.token), { kind: "changed", now: none }, "nobody is left to remove");
  await copied({ people: upTo(30, person) });
  assert.deepEqual(await lines("people"), [30, 0, 0], "listed again, they are back");
});

test("a copy changed the list since the question: nobody is removed, and the new figures come back", async () => {
  const all = upTo(30, person);
  await copied({ people: all });
  await copied({ people: all.slice(0, 3) });
  const asked = await heldNames(db, CRM);
  /* as many as before, and not the same ones */
  await copied({ people: [...all.slice(0, 2), all[29]] });
  const now = await heldNames(db, CRM);
  assert.equal(now.people, asked.people);
  assert.deepEqual(await removeHeld(db, CRM, asked.token), { kind: "changed", now });
  assert.deepEqual(await lines("people"), [30, 27, 0]);
});

test("a copy brings one back while the removal waits for the same lines: nobody is removed", async () => {
  await copied({ people: upTo(30, person) });
  await copied({ people: upTo(3, person) });
  const { token } = await heldNames(db, CRM);
  const page = new pg.Client({ connectionString: testDatabaseUrl(NAME) });
  await page.connect();
  try {
    await page.query("begin");
    await page.query("update crm_person set missing_since = null where id = 'candidate:p20'");
    const removing = removeHeld(db, CRM, token);
    const waiting =
      "select 1 from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock' and state = 'active'";
    while (!(await page.query(waiting)).rows.length) {
      await new Promise(r => setTimeout(r, 10));
      /* a transaction reads who waits once, and keeps that answer */
      await page.query("select pg_stat_clear_snapshot()");
    }
    await page.query("commit");
    const done = await removing;
    assert.ok(done.kind === "changed");
    assert.equal(done.now.people, 26);
    assert.deepEqual(await lines("people"), [30, 26, 0]);
  } finally {
    await page.end();
  }
});

test("an empty list says how many were kept, offers nobody to remove, and its hold waits until the list has somebody", async () => {
  const people = upTo(30, person);
  await copied({ people, clients: upTo(2, client) });
  await copied({ people: people.slice(0, 3), clients: upTo(2, client) });
  const { token } = await heldNames(db, CRM);
  await copied({ people: [], clients: upTo(2, client) });
  assert.deepEqual(await holdOf(db, CRM), { empty: { people: 30, clients: 0 } });
  const asked = await heldNames(db, CRM);
  assert.deepEqual([asked.people, asked.clients, asked.names], [0, 0, []]);
  for (const t of [token, asked.token]) assert.equal((await removeHeld(db, CRM, t)).kind, "changed");
  assert.deepEqual(await lines("people"), [30, 27, 0]);
  await copied({ people: people.slice(0, 3), clients: upTo(2, client) });
  assert.deepEqual(await holdOf(db, CRM), { hold: { people: 27, clients: 0 } });
  await copied({ people, clients: upTo(2, client) });
  assert.deepEqual(await holdOf(db, CRM), {});
});

test("an empty list of clients hides neither the people on hold nor their removal", async () => {
  await copied({ people: upTo(30, person), clients: upTo(4, client) });
  await copied({ people: upTo(3, person) });
  assert.deepEqual(await holdOf(db, CRM), { hold: { people: 27, clients: 0 }, empty: { people: 0, clients: 4 } });
  const { token } = await heldNames(db, CRM);
  assert.deepEqual(await removeHeld(db, CRM, token), { kind: "removed", people: 27, clients: 0 });
  assert.deepEqual(await lines("clients"), [4, 0, 0]);
});

test("a later copy that read somebody ends the word of an empty list, even when it did not reach the end", async () => {
  const people = upTo(150, person);
  await copied({ people });
  await copied({});
  assert.deepEqual(await holdOf(db, CRM), { empty: { people: 150, clients: 0 } });
  const connector: CrmLists = {
    listPeople: async input => {
      if (input.after) throw new Error("the second page fails");
      return { items: people.slice(0, 100), next: "100" };
    },
    listClients: async () => ({ items: [] }),
    listNeeds: async () => ({ items: [] })
  };
  const copy = createContractCopy({ db, name: CRM, connector, log: () => {}, sleep: async () => {} });
  await copy.start({ kind: "manual" });
  await copy.idle();
  assert.deepEqual(await holdOf(db, CRM), {}, "the CRM lists people again");
  assert.deepEqual(await lines("people"), [150, 0, 0]);
});

test("a CRM that never listed anybody says nothing, and neither do another CRM's lines", async () => {
  await copied({ people: upTo(30, person) }, "another");
  await copied({ people: upTo(3, person) }, "another");
  await copied({});
  assert.deepEqual(await holdOf(db, CRM), {});
  assert.equal((await heldNames(db, CRM)).people, 0);
});

test("a newly chosen group does not wait, whoever was on hold included; the same group getting shorter does", async () => {
  const all = upTo(248, person),
    people = all.slice(0, 40);
  await copied({ people: all, clients: upTo(50, client) });
  await copied({ people: all.slice(0, 3), clients: upTo(50, client) });
  assert.deepEqual(await lines("people"), [248, 245, 0]);
  await copied({ people, clients: upTo(12, client) }, CRM, "7");
  assert.deepEqual(await lines("people"), [40, 0, 208]);
  assert.deepEqual(await lines("clients"), [50, 38, 0], "the clients were not chosen: they wait as before");

  await copied({ people: people.slice(0, 5) }, CRM, "7");
  assert.deepEqual(await lines("people"), [40, 35, 208]);
  await copied({ people: people.slice(0, 5) }, CRM, "8");
  assert.deepEqual(await lines("people"), [5, 0, 243], "another group");
});

test("back to everybody waits: whoever was in the group is among them, so a short list is a fault", async () => {
  const all = upTo(248, person);
  await copied({ people: all.slice(0, 40) }, CRM, "7");
  await copied({ people: all.slice(0, 3) });
  assert.deepEqual(await lines("people"), [40, 37, 0]);
  await copied({ people: all });
  assert.deepEqual(await lines("people"), [248, 0, 0]);
});

test("a chosen group with nobody in it removes nobody; once it holds people, whoever is outside leaves", async () => {
  await copied({ people: upTo(248, person) });
  await copied({}, CRM, "7");
  assert.deepEqual(await lines("people"), [248, 0, 0]);
  await copied({ people: upTo(40, person) }, CRM, "7");
  assert.deepEqual(await lines("people"), [40, 0, 208]);
});
