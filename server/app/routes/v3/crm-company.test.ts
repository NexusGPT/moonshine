/* Making a company in the CRM (crm-company.ts): asked once however often it is sent, and said plainly when the CRM cannot
   or did not answer. Stand-in connectors, invented companies, a scratch database.
   Run: node --test server/app/routes/v3/crm-company.test.ts */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { IncomingMessage } from "node:http";
import { Socket } from "node:net";
import pg from "pg";
import { createDatabase } from "../../db/index.ts";
import type { Database } from "../../db/database.ts";
import { TEST_SERVER } from "../../db/test-server.ts";
import { ConnectorError } from "../../../connectors/errors.ts";
import { routes, wireCrmCompanies, type CompanyCtx, type CompanySource } from "./crm-company.ts";

const NAME = `ms_scratch_company_${process.pid}_${randomBytes(3).toString("hex")}`;
let db: Database;
before(async () => {
  const admin = new pg.Client({ connectionString: `${TEST_SERVER}/postgres` });
  await admin.connect();
  await admin.query(`create database ${NAME}`);
  await admin.end();
  db = createDatabase({ connectionString: `${TEST_SERVER}/${NAME}`, applicationName: "crm-company-test" });
});
after(async () => {
  wireCrmCompanies(null);
  await db?.close?.();
  const admin = new pg.Client({ connectionString: `${TEST_SERVER}/postgres` });
  await admin.connect();
  await admin.query(`drop database ${NAME} with (force)`);
  await admin.end();
});

function ctxOf(body?: unknown) {
  const req = Object.assign(new IncomingMessage(new Socket()), {
    method: body ? "POST" : "GET",
    headers: { "x-vibe-auth-via": "session", "x-vibe-user-id": "user-9", "x-vibe-user-email": "kim@example.com" }
  });
  const sent: { status?: number; body?: unknown } = {};
  const ctx: CompanyCtx = {
    requestId: "company-test",
    twin: false,
    db,
    req,
    readJson: async () => body,
    json: (status, b) => {
      Object.assign(sent, { status, body: b });
    },
    fail: (code, message) => {
      throw Object.assign(new Error(message), { code });
    }
  };
  return { ctx, sent };
}
const post = routes.find(r => r.method === "POST")?.handler;
const get = routes.find(r => r.method === "GET")?.handler;
assert.ok(post && get);

/* a CRM that answers as told, and counts how often it is asked to make */
function crm(answer: () => Promise<{ crmId: string; created: boolean }>): CompanySource & { asked: number } {
  const c = {
    asked: 0,
    sample: false,
    createCompany: async () => {
      c.asked += 1;
      return answer();
    }
  };
  wireCrmCompanies(async () => c);
  return c;
}
const made = async () => ({ crmId: "company-7", created: true });

test("the screen can ask whether the CRM in use makes companies", async () => {
  crm(made);
  assert.deepEqual(await get(ctxOf().ctx), { mode: "real", enabled: true, reason: null });
  wireCrmCompanies(async () => ({ sample: false }));
  const out = Object(await get(ctxOf().ctx));
  assert.deepEqual([out.enabled, out.reason], [false, "The CRM connector of this installation makes no company"]);
  const answered = Object(await post(ctxOf({ name: "Invented Works" }).ctx));
  assert.equal(answered.available, false);
});

test("sent twice, or twice at once, the CRM is asked once and the answer is kept for the screens", async () => {
  const c = crm(made);
  const body = { name: "Invented Works", domain: "invented-works.example", sector: "Utilities" };
  const both = await Promise.allSettled([post(ctxOf(body).ctx), post(ctxOf(body).ctx)]);
  assert.equal(c.asked, 1);
  assert.ok(both.some(r => r.status === "fulfilled" && Object(r.value).crmId === "company-7"));
  assert.deepEqual(await post(ctxOf(body).ctx), { written: true, created: false, crmId: "company-7" });
  assert.equal(c.asked, 1);
  const { rows } = await db.query("select value from app_state where key = 'x.crm-write'");
  const kept = Object(rows[0]).value.d.companies["d:invented-works.example"];
  assert.deepEqual([kept.state, kept.crmId, kept.by, kept.name], ["made", "company-7", "user-9", "Invented Works"]);
});

test("no answer from the CRM: a second try waits, so that no second company is made", async () => {
  const c = crm(async () => {
    throw new ConnectorError("unavailable", "no answer");
  });
  const first = ctxOf({ name: "Quiet Works" });
  await post(first.ctx);
  assert.equal(first.sent.status, 503);
  const again = ctxOf({ name: "quiet works" });
  await post(again.ctx);
  assert.deepEqual([again.sent.status, c.asked], [503, 1]);
});

test("a refusal or a failed look made nothing, so the next try asks again", async () => {
  const c = crm(async () => {
    throw new ConnectorError("refused", "HubSpot answered 403");
  });
  await assert.rejects(post(ctxOf({ name: "Refused Works" }).ctx), (e: { code?: string }) => e.code === "refused");
  await assert.rejects(post(ctxOf({ name: "Refused Works" }).ctx));
  assert.equal(c.asked, 2);
  await assert.rejects(
    post(ctxOf({ name: "x", domain: "not a domain" }).ctx),
    (e: { code?: string }) => e.code === "invalid"
  );
});

test("a key that may not make companies: the client is kept here, and the person reads what to add", async () => {
  crm(async () => {
    throw Object.assign(new ConnectorError("refused", "HubSpot answered 403"), {
      missing: ["crm.objects.companies.write"],
      how: "In HubSpot add crm.objects.companies.write to the key."
    });
  });
  const { ctx } = ctxOf({ name: "Kept Works", domain: "kept-works.example" });
  const out = await post(ctx);
  assert.deepEqual(out, {
    written: false,
    kept: true,
    reason: "In HubSpot add crm.objects.companies.write to the key."
  });
  const { rows } = await db.query(
    "select name, domain, raw ->> 'connector' as c from crm_company where name = 'Kept Works'"
  );
  assert.deepEqual(rows, [{ name: "Kept Works", domain: "kept-works.example", c: "@file" }]);
  await post(ctxOf({ name: "Kept Works", domain: "kept-works.example" }).ctx);
  assert.equal((await db.query("select 1 from crm_company where name = 'Kept Works'")).rows.length, 1, "kept once");
});
