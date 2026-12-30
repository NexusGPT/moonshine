// node --test server/app/routes/v3/crm-write.test.ts : the CRM write route of "Add to the CRM" (W6). GET says whether the CRM
// connector can write (it has writeCandidate); POST checks the body, writes a candidate record through the connector and answers
// { written: true, crmId }, 409 { exists, crmId } when the CRM holds the person, { available: false, reason } when the connector
// only reads. The connector is a stub that counts its writes, over a scratch database: a saved person goes to the copy of the CRM
// (server/app/crm-copy/save-person.test.ts). No network. Every value is invented.
// Run: DATABASE_URL="postgres://app@127.0.0.1:54329/app_test" node --test server/app/routes/v3/crm-write.test.ts
import test, { after, before, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { ApiError, ERROR_STATUS } from "../../router.ts";
import type { Ctx } from "../../router.ts";
import { ConnectorError } from "../../../connectors/errors.ts";
import type { Database } from "../../db/database.ts";
import { scratchDatabase } from "../../schedule/tests/_scratch.ts";

/* The route file is loaded softly so that, before it exists, every test fails on its assertion (no route), not on an import crash. */
let routes: typeof import("./crm-write.ts").routes = [];
let wireCrmWriter: typeof import("./crm-write.ts").wireCrmWriter = () => {};
let NO_WRITE = "",
  KIND_OFF = "";
try {
  ({ routes, wireCrmWriter, NO_WRITE, KIND_OFF } = await import("./crm-write.ts"));
} catch (e) {
  routes = [];
}

const PATH = "/api/v3/crm/write";
let db: Database, drop: () => Promise<void>;
before(async () => {
  ({ db, drop } = await scratchDatabase());
});
after(() => drop());
let writes: unknown[] = [];
const held = new Set();
/** a CRM that gives no record back: the route answers by what the write said */
const getPerson = async () => {
  throw new ConnectorError("not-found");
};
const inUse = (connector: import("./crm-write.ts").WriteSource) => async () => ({ name: "invented", connector });
const writing = {
  label: "Invented CRM",
  getPerson,
  async writeCandidate(a) {
    writes.push(a);
    const crmId = `candidate-${a.personId}`;
    if (held.has(crmId)) return { crmId, created: false };
    held.add(crmId);
    return { crmId, created: true };
  }
};
const reading = { label: "Invented CRM", getPerson };
const env = { ...process.env };

async function call(method: string, { body, signedIn = true }: { body?: unknown; signedIn?: boolean } = {}) {
  const route = routes.find(r => r.method === method && r.path === PATH);
  assert.ok(route, `no route ${method} ${PATH}`);
  let sent: { status: number; body: unknown } | null = null;
  const req = Object.assign(new IncomingMessage(new Socket()), {
    headers: signedIn ? { "x-vibe-auth-via": "session", "x-vibe-user-id": "invented-user" } : {}
  });
  const ctx: Ctx = {
    req,
    res: new ServerResponse(req),
    url: new URL(`http://x${PATH}`),
    db,
    requestId: "test-req",
    twin: false,
    params: {},
    query: new URLSearchParams(""),
    readJson: async () => body,
    json: (status, b) => {
      sent = { status, body: b };
    },
    fail: (code, message, field = null) => {
      throw new ApiError(code, message, field);
    }
  };
  try {
    const value = await route.handler(ctx);
    const done = sent ?? { status: 200, body: value };
    return { status: done.status, body: done.body === undefined ? undefined : JSON.parse(JSON.stringify(done.body)) };
  } catch (e) {
    if (!(e instanceof ApiError))
      return { status: 500, body: { error: { code: "internal", message: String(e?.message ?? e) } } };
    return { status: ERROR_STATUS[e.code], body: { error: { code: e.code, message: e.message, field: e.field } } };
  }
}

const good = (over = {}) => ({
  kind: "candidate",
  person: { id: "sample-7", name: "Invented Person" },
  fields: { name: "Invented Person", title: "Invented title", email: "invented@example.com" },
  leftOut: [],
  ...over
});

beforeEach(async () => {
  await db.query("delete from crm_person");
  await db.query("delete from app_state where key like '@server/crm-doubles.%'");
  writes = [];
  held.clear();
  wireCrmWriter(inUse(writing));
});
afterEach(() => {
  wireCrmWriter(null);
  if (env.CRM_MODE === undefined) delete process.env.CRM_MODE;
  else process.env.CRM_MODE = env.CRM_MODE;
});

test("W6 GET: enabled true when the CRM connector can write, false with the reason when it only reads", async () => {
  process.env.CRM_MODE = "sample";
  let r = await call("GET");
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body, { mode: "real", enabled: true, reason: null, fields: null });
  wireCrmWriter(inUse(reading));
  r = await call("GET");
  assert.deepEqual(r.body, { mode: "sample", enabled: false, reason: NO_WRITE, fields: null });
  wireCrmWriter(async () => {
    throw new Error("invented load failure");
  });
  r = await call("GET");
  assert.equal(r.body.enabled, false);
  assert.ok(r.body.reason);
  assert.equal(writes.length, 0);
});

test("W6 POST: a candidate is written once through the connector; the second write is 409 exists with the same crmId", async () => {
  let r = await call("POST", { body: good() });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(r.body, { written: true, crmId: "candidate-sample-7", key: "candidate:candidate-sample-7" });
  assert.deepEqual(writes, [
    {
      personId: "sample-7",
      name: "Invented Person",
      emails: ["invented@example.com"],
      fields: { name: "Invented Person", title: "Invented title", email: "invented@example.com" }
    }
  ]);
  r = await call("POST", { body: good() });
  assert.equal(r.status, 409);
  assert.deepEqual(r.body, { exists: true, crmId: "candidate-sample-7", key: null, name: null });
});

test("W6 POST: a field left out is not written; the name falls back to person.name", async () => {
  const r = await call("POST", { body: good({ leftOut: ["email"], fields: { title: "Invented title" } }) });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.deepEqual(writes[0], { personId: "sample-7", name: "Invented Person", fields: { title: "Invented title" } });
});

test("W6 POST: a first or last name corrected in the panel is the name of the record", async () => {
  await call("POST", { body: good({ fields: { first: "Inventa", last: "Persson", title: "Invented title" } }) });
  assert.deepEqual(writes[0], {
    personId: "sample-7",
    name: "Inventa Persson",
    fields: { first: "Inventa", last: "Persson", title: "Invented title" }
  });
});

test("W6 POST: note and state are not written; a connector that only reads answers { available: false, reason }", async () => {
  for (const b of [
    good({ kind: "note", fields: { type: "Call", text: "Invented note" } }),
    good({ kind: "state", fields: { state: "1st Interview" } })
  ]) {
    const r = await call("POST", { body: b });
    assert.deepEqual(r.body, { available: false, reason: KIND_OFF });
  }
  wireCrmWriter(inUse(reading));
  const r = await call("POST", { body: good() });
  assert.deepEqual(r.body, { available: false, reason: NO_WRITE });
  assert.equal(writes.length, 0);
});

/** a CRM that answers every write with this error */
const failing = (code: ConstructorParameters<typeof ConnectorError>[0], more: Partial<ConnectorError> = {}) =>
  inUse({
    ...writing,
    async writeCandidate() {
      throw Object.assign(new ConnectorError(code, "invented words"), more);
    }
  });

test("W6 POST: the CRM's refusal of a record is a 422 with its reason", async () => {
  wireCrmWriter(failing("invalid"));
  const r = await call("POST", { body: good() });
  assert.equal(r.status, 422);
  assert.deepEqual(r.body, {
    error: { code: "refused", message: "the CRM did not take the record: invented words", field: null }
  });
});

test("W6 POST: a key that may not write is told by the name of the permission, and no field is blamed", async () => {
  wireCrmWriter(failing("refused", { missing: ["people.write"] }));
  let r = await call("POST", { body: good() });
  assert.equal(r.status, 422);
  assert.deepEqual(r.body, {
    error: { code: "refused", message: "the key needs one more permission: people.write", field: null },
    byKey: true
  });
  wireCrmWriter(failing("refused"));
  r = await call("POST", { body: good() });
  assert.deepEqual([r.status, r.body.error.message, r.body.byKey], [422, "the CRM refused the key", true]);
});

test("W6 POST: a CRM that is silent when asked to write may have written; one that said no has not", async () => {
  wireCrmWriter(failing("unavailable"));
  let r = await call("POST", { body: good() });
  assert.equal(r.status, 503);
  assert.deepEqual(r.body, {
    error: { code: "unavailable", message: "the CRM did not say whether it took the person", field: null }
  });
  for (const [code, more, why] of [
    ["unavailable", { notSent: true }, "the CRM did not answer"],
    ["rate-limited", {}, "the CRM asked to wait"]
  ] as const) {
    wireCrmWriter(failing(code, more));
    r = await call("POST", { body: good() });
    assert.equal(r.status, 503);
    assert.deepEqual(r.body, { error: { code: "unavailable", message: why, field: null }, written: false });
  }
});

test("W6 GET: a write is a sample only when the CRM in use is one, whatever the older switch of the environment says", async () => {
  delete process.env.CRM_MODE;
  assert.equal((await call("GET")).body.mode, "real");
  wireCrmWriter(inUse({ ...writing, sample: true }));
  assert.equal((await call("GET")).body.mode, "sample");
});

test("W6: the fields the CRM takes are told, null when it names none", async () => {
  assert.equal((await call("GET")).body.fields, null);
  wireCrmWriter(inUse({ ...writing, writeFields: ["first", "last"] }));
  assert.deepEqual((await call("GET")).body.fields, ["first", "last"]);
});

test("W6 POST: the LinkedIn address goes with the person, also when it is left out of the fields; no address is none", async () => {
  const linkedin = "https://www.linkedin.com/in/inv-person";
  await call("POST", {
    body: good({ person: { id: "sample-7", name: "Invented Person", linkedin }, leftOut: ["linkedin"] })
  });
  await call("POST", { body: good({ person: { id: "sample-8", name: "Invented Person", linkedin: null } }) });
  assert.deepEqual(
    writes.map(w => Reflect.get(Object(w), "linkedin")),
    [linkedin, undefined]
  );
});

test("W6 POST: every e-mail they are known by goes with the person, sent as a field or not; what is no text is none", async () => {
  const emails = ["second@example.com", 7, null, " "];
  await call("POST", {
    body: good({ person: { id: "sample-7", name: "Invented Person", emails }, fields: { title: "Fitter" } })
  });
  await call("POST", { body: good({ person: { id: "sample-8", emails: "second@example.com" } }) });
  assert.deepEqual(
    writes.map(w => [Reflect.get(Object(w), "emails"), Reflect.get(Object(w), "fields").email]),
    [
      [["second@example.com"], undefined],
      [["invented@example.com"], "invented@example.com"]
    ]
  );
});

test("W6 POST: the answer names the record's key in the copy, by which the page knows them at once", async () => {
  const held = { id: "701", headline: null, email: null, location: null, skills: [], positions: [], history: [] };
  wireCrmWriter(
    inUse({
      ...writing,
      getPerson: async () => ({ ...held, name: "Invented Person" }),
      writeCandidate: async () => ({ crmId: "701", created: true })
    })
  );
  assert.deepEqual((await call("POST", { body: good() })).body, { written: true, crmId: "701", key: "candidate:701" });
});

test("W6 POST: a wrong body is a 400 naming its field", async () => {
  const cases = [
    [null, null],
    [[], null],
    ["text", null],
    [good({ kind: "delete" }), "kind"],
    [good({ kind: undefined }), "kind"],
    [good({ person: null }), "person"],
    [good({ person: "x" }), "person"],
    [good({ person: {} }), "person"],
    [good({ fields: null }), "fields"],
    [good({ fields: [] }), "fields"],
    [good({ fields: {} }), "fields"],
    [good({ person: { id: "sample-7" }, fields: { title: "Invented title" } }), "fields"],
    [good({ leftOut: "email" }), "leftOut"],
    [good({ leftOut: [3] }), "leftOut"],
    [good({ leftOut: ["email"], fields: { first: "A", email: "invented@example.com" } }), "leftOut"]
  ];
  for (const [b, field] of cases) {
    const r = await call("POST", { body: b });
    assert.equal(r.status, 400, `body ${JSON.stringify(b)} gave ${r.status} ${JSON.stringify(r.body)}`);
    assert.equal(r.body.error.code, "invalid");
    assert.equal(r.body.error.field, field, `body ${JSON.stringify(b)}`);
  }
  assert.equal(writes.length, 0);
});

test("W6 who may call: a person not signed in gets 401 on GET and POST", async () => {
  for (const m of ["GET", "POST"]) {
    const r = await call(m, { body: good(), signedIn: false });
    assert.equal(r.status, 401, JSON.stringify(r.body));
    assert.equal(r.body.error.code, "unauthenticated");
  }
  assert.equal(writes.length, 0);
});
