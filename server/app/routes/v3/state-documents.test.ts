/* The documents the redrawn screens add to app_state: views per person, own fields and their values, teams of a client, the
   tiles of Home. Each one is checked on write, and two people who write at once both keep their change. Invented people.
   Run: node --test server/app/routes/v3/state-documents.test.ts */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import pg from "pg";
import { createDatabase } from "../../db/index.ts";
import type { Database } from "../../db/database.ts";
import { ensureState } from "../../crm-copy/schema.ts";
import { TEST_SERVER } from "../../db/test-server.ts";
import { merge } from "../../../../public/app/ui/store-merge.ts";
import type { StoreDoc } from "../../../../public/app/ui/store.ts";
import { routes } from "./state.ts";
import type { Ctx } from "../../router.ts";

const NAME = `ms_scratch_docs_${process.pid}_${randomBytes(3).toString("hex")}`;
let db: Database;

function pick<R extends { method: string; path: string }>(list: R[], method: string, path?: string): R {
  const found = list.find(r => r.method === method && (path === undefined || r.path === path));
  assert.ok(found);
  return found;
}
const GET1 = pick(routes, "GET", "/api/v3/state/:key").handler;
const PUT = pick(routes, "PUT").handler;

const ANA = { id: "u-ana-invented", email: "ana.invented@example.com" };
const BO = { id: "u-bo-invented", email: "bo.invented@example.com" };

function ctxOf(who: { id: string; email: string }, key: string, body?: unknown): Ctx {
  const req = Object.assign(new IncomingMessage(new Socket()), {
    method: body ? "PUT" : "GET",
    headers: { "x-vibe-auth-via": "session", "x-vibe-user-id": who.id, "x-vibe-user-email": who.email }
  });
  return {
    requestId: "docs-test",
    twin: false,
    db,
    query: new URLSearchParams(),
    params: { key },
    req,
    res: new ServerResponse(req),
    url: new URL("http://x/"),
    readJson: async () => body,
    json: (status, b) => {
      throw Object.assign(new Error("json " + status), { sent: { status, body: b } });
    },
    fail: (code, message) => {
      throw Object.assign(new Error(message), { code });
    }
  };
}
const doc = (d: unknown) => ({ v: 1, d });
type Put = { at: string };
const put = async (key: string, d: unknown, base?: string | null, who = ANA): Promise<Put> => {
  const out = await PUT(ctxOf(who, key, { value: doc(d), ...(base === undefined ? {} : { base }) }));
  assert.ok(out && typeof out === "object" && "at" in out && typeof out.at === "string");
  return { at: out.at };
};
const read = async (key: string, who = ANA) => {
  const out = await GET1(ctxOf(who, key));
  assert.ok(out && typeof out === "object" && "value" in out);
  return out;
};
const refused = (p: Promise<unknown>, words: RegExp) =>
  assert.rejects(p, (e: Error & { code?: string }) => {
    assert.equal(e.code, "invalid");
    assert.match(e.message, words);
    return true;
  });
/* what store.ts does on a 409: merge the database's document into its own, and save again on the newer version */
async function save(key: string, base: unknown, mine: StoreDoc, at: string | null, who = ANA) {
  try {
    return await put(key, mine, at, who);
  } catch (e) {
    assert.ok(e && typeof e === "object" && "sent" in e);
    const { body } = Object(e.sent);
    const b: StoreDoc = JSON.parse(JSON.stringify(base ?? null));
    return put(key, merge(b ?? undefined, mine, body.current.value.d), body.current.at, who);
  }
}

before(async () => {
  const admin = new pg.Client({ connectionString: `${TEST_SERVER}/postgres` });
  await admin.connect();
  await admin.query(`create database ${NAME}`);
  await admin.end();
  db = createDatabase({ connectionString: `${TEST_SERVER}/${NAME}`, applicationName: "state-documents-test" });
  await ensureState(db);
});
after(async () => {
  await db?.close?.();
  const admin = new pg.Client({ connectionString: `${TEST_SERVER}/postgres` });
  await admin.connect();
  await admin.query(`drop database ${NAME} with (force)`);
  await admin.end();
});

const VIEW = {
  id: "v1",
  n: "My pipeline",
  cols: ["name", "step"],
  widths: { step: 140 },
  frozen: "name",
  sorts: [{ k: "step", d: -1 }],
  group: "step",
  filters: [{ c: "step", op: "in", v: ["Replied"] }],
  totals: { step: "fil" },
  line: "medium",
  order: ["p2", "p1"],
  names: { step: "Where" }
};

test("ui.views is one person's own, whole, and a wrong shape is refused", async () => {
  await put("ui.views", { lists: { people: { current: "v1", views: [VIEW] } } });
  assert.deepEqual((await read("ui.views")).value, doc({ lists: { people: { current: "v1", views: [VIEW] } } }));
  await assert.rejects(GET1(ctxOf(BO, "ui.views")), (e: { code?: string }) => e.code === "not-found");
  await refused(put("ui.views", { lists: { invoices: { views: [] } } }), /invoices|lists/);
  await refused(put("ui.views", { lists: { people: { views: [{ ...VIEW, line: "huge" }] } } }), /line/);
  await refused(put("ui.views", { lists: { people: { views: [VIEW, VIEW] } } }), /id/);
});

const AT = "2026-12-31T10:00:00.000Z";
const field = (id: string, ty: string, more: object = {}) => ({
  id,
  of: "person",
  n: `Field ${id}`,
  ty,
  by: ANA.id,
  at: AT,
  ...more
});
const CHOICES = {
  choices: [
    { id: "a", n: "Alpha" },
    { id: "b", n: "Beta" }
  ]
};

test("a list keeps its choice of cards or table", async () => {
  const lists = { needs: { current: "v1", views: [VIEW], layout: "cards" } };
  await put("ui.views", { lists });
  assert.deepEqual((await read("ui.views")).value, doc({ lists }));
  await refused(put("ui.views", { lists: { needs: { views: [], layout: "board" } } }), /layout/);
});

test("x.fields holds typed fields, each once", async () => {
  await put("x.fields", [field("f1", "text")]);
  await refused(put("x.fields", [field("f1", "colour")]), /ty/);
  await refused(put("x.fields", [field("f1", "text"), field("f1", "num")]), /id/);
  await refused(put("x.fields", [{ ...field("f1", "text"), of: "invoice" }]), /of/);
});

const GOOD: [string, unknown, unknown][] = [
  ["text", "a few words", 4],
  ["long", "many\nwords", {}],
  ["num", 12.5, "12"],
  ["money", 90000, "90 000"],
  ["pct", 40, true],
  ["rate", 4, 6],
  ["date", "2026-12-31", "31/12/2026"],
  ["datetime", "2026-12-31T09:30:00Z", "2026-12-31"],
  ["one", "a", "c"],
  ["many", ["a", "b"], ["a", "a"]],
  ["chk", false, "no"],
  ["email", "kim@example.com", "kim"],
  ["phone", "+44 7700 900123", "call me"],
  ["link", "example.com/page", "javascript:alert(1)"],
  ["per", "u-ana-invented", ""],
  ["file", { id: "d1", name: "cv.pdf", mime: "application/pdf", size: 1200, at: AT }, "cv.pdf"]
];

test("a value is checked against the type of its field", async () => {
  await put(
    "x.fields",
    GOOD.map(([ty]) => field(`t-${ty}`, ty, ty === "one" || ty === "many" ? { op: CHOICES } : {}))
  );
  let at: string | null = null;
  const values: Record<string, unknown> = {};
  for (const [ty, good, bad] of GOOD) {
    await refused(
      put("x.field-values.person", { p1: { ...values, [`t-${ty}`]: bad } }, at),
      new RegExp(`Field t-${ty}`)
    );
    values[`t-${ty}`] = good;
    at = (await put("x.field-values.person", { p1: values }, at)).at;
  }
  await refused(put("x.field-values.person", { p1: { nothing: "x" } }, at), /no field/);
  await refused(put("x.field-values.need", { n1: { "t-text": "x" } }), /no field/);
  await refused(put("x.field-values.invoice", { n1: {} }), /person, need, client or sequence/);
});

test("a deleted field keeps its values, and a value that no longer fits does not block the others", async () => {
  await put("x.fields", [field("kept", "one", { op: CHOICES }), field("other", "text")]);
  await put("x.field-values.sequence", {}, undefined);
  await put("x.fields", [
    { ...field("kept", "one", { op: CHOICES }), of: "sequence" },
    { ...field("other", "text"), of: "sequence" }
  ]);
  const { at } = await put("x.field-values.sequence", { s1: { kept: "a" } });
  await put("x.fields", [
    { ...field("kept", "one", { op: { choices: [{ id: "b", n: "Beta" }] }, gone: AT }), of: "sequence" },
    { ...field("other", "text"), of: "sequence" }
  ]);
  await put("x.field-values.sequence", { s1: { kept: "a", other: "still saved" } }, at);
});

test("two people who add values at once both keep theirs", async () => {
  await put("x.fields", [
    { ...field("c1", "text"), of: "client" },
    { ...field("c2", "text"), of: "client" }
  ]);
  const seen = { acme: {} };
  const { at } = await put("x.field-values.client", seen);
  await save("x.field-values.client", seen, { acme: { c1: "from Ana" } }, at, ANA);
  await save("x.field-values.client", seen, { acme: { c2: "from Bo" } }, at, BO);
  assert.deepEqual((await read("x.field-values.client")).value, doc({ acme: { c1: "from Ana", c2: "from Bo" } }));
});

const team = (id: string, more: object = {}) => ({
  id,
  client: "client-1",
  n: `Team ${id}`,
  people: [{ id: "contact-1", role: "decides" }],
  ...more
});

test("x.client-teams: the teams of a client, and two writers keep both teams", async () => {
  const seen = [team("t1", { place: "Antwerp", doing: "Buys", steps: ["CV", "Interview"] })];
  const { at } = await put("x.client-teams", seen);
  await save("x.client-teams", seen, [...seen, team("t2", { up: "t1" })], at, ANA);
  await save("x.client-teams", seen, [...seen, team("t3")], at, BO);
  const out = Object((await read("x.client-teams")).value);
  assert.deepEqual(out.d.map((t: { id: string }) => t.id).sort(), ["t1", "t2", "t3"]);
  await refused(put("x.client-teams", [team("t1", { up: "t1" })]), /itself/);
  await refused(put("x.client-teams", [team("t1", { people: [{ id: "c", role: "boss" }] })]), /role/);
});

test("ui.home: the tiles of a layout are checked; what Home kept before is read as before", async () => {
  await put("ui.home", { client: "", mine: true, days: 7 });
  const tile = {
    id: "fn",
    t: "chart",
    x: 0,
    y: 2,
    w: 8,
    h: 10,
    s: { m: "reach", by: "stage", c: "client", k: "flow", per: 4, f: { source: ["CRM"] } }
  };
  await put("ui.home", { client: "", layout: [tile] });
  await refused(put("ui.home", { client: "", layout: [{ ...tile, w: 0 }] }), /w/);
  await refused(put("ui.home", { client: "", layout: [tile, tile] }), /id/);
});

test("x.crm-write is the server's: no page writes it", async () => {
  await assert.rejects(put("x.crm-write", { companies: {} }), (e: { code?: string }) => e.code === "forbidden");
});

test("the key of a field file's content is one of the field files, so no other document can be named", async () => {
  await put("x.fields", [field("cv", "file")]);
  const file = { id: "d1", name: "cv.pdf", mime: "application/pdf", size: 1, at: AT };
  await refused(put("x.field-values.person", { p9: { cv: { ...file, key: "x.needs" } } }), /Field cv/);
  await put("x.field-values.person", { p9: { cv: { ...file, key: "needdoc-f.field-f-abc1" } } });
});

test("a rating is a whole number from 1 to 5", async () => {
  await put("x.fields", [field("r", "rate")]);
  await refused(put("x.field-values.person", { p10: { r: 0 } }), /Field r/);
  await refused(put("x.field-values.person", { p10: { r: 3.5 } }), /Field r/);
  await put("x.field-values.person", { p10: { r: 5 } });
});
