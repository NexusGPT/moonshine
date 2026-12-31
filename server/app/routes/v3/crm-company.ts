/* A new client made in the CRM (createCompany of the CRM contract, optional).

   GET  /api/v3/crm/company  -> { mode, enabled, reason }: whether the connected CRM makes companies; mode "sample" reaches nobody
   POST /api/v3/crm/company  { name, domain?, sector? }
        -> { written: true, created, crmId, sectorWritten? }   created false: the CRM held it already, or it was made from here before
        -> { available: false, reason }                        the connector makes no company
        -> 422 `refused`                                       the CRM did not take it, or refused the key or a permission of it
        -> 503 with written: false                             the CRM did not say whether it took it: try again in a minute

   No company twice: a CRM finds a new record by search only a while after it is made, so what was asked is kept in the
   document x.crm-write (written here alone; screens read it). While an ask has no answer, the next one waits WAIT_MS, and
   then the connector looks before it makes. The copy of the CRM takes the company at its next run.
   Who may call: a signed-in person or the app's own token. */

import { createHash } from "node:crypto";
import { plain } from "../../crm-copy/common.ts";
import { ensureCrmCopy } from "../../crm-copy/schema.ts";
import { FILE_SOURCE } from "../../crm-copy/sources.ts";
import type { Ctx } from "../../router.ts";
import type { CallerCtx } from "../../identity/caller.ts";
import type { CrmConnector } from "../../../connectors/contracts/crm.ts";
import type { Database, Rows } from "../../db/database.ts";
import contract from "../../../connectors/contracts/crm.ts";
import { resolveCaller } from "../../identity/caller.ts";
import { bodyOf } from "../_body.ts";
import { crmInUse } from "../../crm-copy/engine.ts";
import { ensureState } from "../../crm-copy/schema.ts";
import { ConnectorError, messageOf } from "../../../connectors/errors.ts";
import { crmWritesSchema, type CrmWrites } from "../../../../src/contracts/documents.ts";

export type CompanyCtx = Pick<Ctx, "requestId" | "twin" | "readJson" | "json" | "fail"> &
  Pick<CallerCtx, "req"> & { db: Database };
export type CompanySource = Pick<CrmConnector, "sample" | "createCompany">;

const PATH = "/api/v3/crm/company";
const KEY = "x.crm-write";
export const NO_COMPANY = "The CRM connector of this installation makes no company";
export const UNSURE = "the CRM did not say whether it took the company: try again in a minute";
export const WAIT_MS = 60_000;

const fromSettings = async (): Promise<CompanySource | null> => (await crmInUse())?.connector() ?? null;
let connectorOf = fromSettings;
/** Tests: the connector the route uses; null puts back the installation's. */
export function wireCrmCompanies(fn: (() => Promise<CompanySource | null>) | null) {
  connectorOf = fn ?? fromSettings;
}

async function caller(ctx: CompanyCtx) {
  const c = await resolveCaller(ctx);
  if (c.via !== "session" && c.via !== "app-token") ctx.fail("unauthenticated", "sign in to write to the CRM");
  if (c.inGroup === false) ctx.fail("forbidden", "this person is outside the group of the app");
  return c.userId ?? null;
}
async function writer() {
  try {
    const c = await connectorOf();
    return c && typeof c.createCompany === "function" ? { c, create: c.createCompany.bind(c) } : null;
  } catch (e) {
    console.error(`[app:v3-crm-company] the CRM connector did not load: ${messageOf(e).split("\n")[0]}`);
    return null;
  }
}

type Companies = CrmWrites["companies"];
/* The kept asks, read and changed under the row's lock, so that two clicks at once ask the CRM once. */
async function kept<T>(db: Database, by: string | null, change: (companies: Companies) => T): Promise<T> {
  await ensureState(db);
  return db.transaction(async tx => {
    await tx.query(
      "insert into app_state (key, value, updated_by) values ($1, $2::jsonb, $3) on conflict (key) do nothing",
      [KEY, JSON.stringify({ v: 1, d: { companies: {} } }), by]
    );
    const { rows }: Rows<{ value: { d?: unknown } }> = await tx.query(
      "select value from app_state where key = $1 for update",
      [KEY]
    );
    const d: CrmWrites = crmWritesSchema.safeParse(rows[0]?.value?.d).data ?? { companies: {} },
      out = change(d.companies);
    await tx.query("update app_state set value = $2::jsonb, updated_at = now(), updated_by = $3 where key = $1", [
      KEY,
      JSON.stringify({ v: 1, d }),
      by
    ]);
    return out;
  });
}

const body = contract.functions.createCompany.input;

/** A client no CRM holds: a line of the copy that no run of a connector reads or removes (crm-copy/sources.ts FILE_SOURCE). */
async function keepHere(db: Database, company: { name: string; domain?: string }, key: string) {
  await ensureCrmCopy(db);
  const id = `moonshine-${createHash("sha256").update(key).digest("hex").slice(0, 16)}`;
  await db.query(
    `insert into crm_company (crm_id, name, state, website, domain, domain_source, raw, name_search)
     values ($1, $2, 1, $3, $3, $4, $5::jsonb, $6) on conflict (crm_id) do nothing`,
    [
      id,
      company.name,
      company.domain ?? null,
      company.domain ? "website" : null,
      JSON.stringify({ connector: FILE_SOURCE }),
      plain(company.name)
    ]
  );
}

export const routes = [
  {
    method: "GET",
    path: PATH,
    handler: async (ctx: CompanyCtx) => {
      await caller(ctx);
      const w = await writer();
      return { mode: w?.c.sample ? "sample" : "real", enabled: Boolean(w), reason: w ? null : NO_COMPANY };
    }
  },
  {
    method: "POST",
    path: PATH,
    handler: async (ctx: CompanyCtx) => {
      const by = await caller(ctx),
        company = await bodyOf(ctx, body),
        w = await writer();
      if (!w) return { available: false, reason: NO_COMPANY };
      const key = company.domain ? `d:${company.domain}` : `n:${company.name.toLowerCase()}`,
        now = Date.now();
      const before = await kept(ctx.db, by, all => {
        const old = all[key];
        if (old?.state === "made" || (old && now - Date.parse(old.at) < WAIT_MS)) return old;
        all[key] = { name: company.name, state: "asked", at: new Date(now).toISOString(), by };
        return null;
      });
      const unsure = () => {
        ctx.json(503, { error: { code: "unavailable", message: UNSURE, field: null }, written: false });
        return undefined;
      };
      if (before) return before.state === "made" ? { written: true, created: false, crmId: before.crmId } : unsure();
      try {
        const out = await w.create(company);
        await kept(ctx.db, by, all => {
          all[key] = { ...all[key], name: company.name, state: "made", crmId: out.crmId };
        });
        console.info(`[app:v3-crm-company] req=${ctx.requestId} company ${out.created ? "made" : "held"}`);
        return { written: true, ...out };
      } catch (e) {
        const code = e instanceof ConnectorError ? e.code : "unavailable",
          nothingMade = e instanceof ConnectorError && (code !== "unavailable" || e.notSent === true);
        console.error(`[app:v3-crm-company] req=${ctx.requestId} ${messageOf(e).split("\n")[0]}`);
        if (!nothingMade) return unsure();
        await kept(ctx.db, by, all => {
          delete all[key];
        });
        const missing = e instanceof ConnectorError ? (e.missing ?? []) : [];
        if (missing.length) {
          /* a key that may not make companies stops no work: the client is kept here, and the person reads what to add */
          await keepHere(ctx.db, company, key);
          return {
            written: false,
            kept: true,
            reason: (e instanceof ConnectorError && e.how) || `the CRM refused the key: it needs ${missing.join(", ")}`
          };
        }
        return ctx.fail("refused", `the CRM did not take the company: ${messageOf(e).split("\n")[0]}`);
      }
    }
  }
];
