/* The CRM write route of "Add to the CRM" (public/app/ui/crm-write.ts).

   GET  /api/v3/crm/write  -> { mode, enabled, reason, fields }
        mode: "sample" when the CRM in use is the sample, else "real": the page marks a write that reaches nobody;
        enabled: the installation's CRM connector can write (it has the contract's optional writeCandidate,
        server/connectors/contracts/crm.ts); reason: null when it can, else the words the page shows on its button;
        fields: those the CRM takes (the connector's writeFields), null when it names none.
   POST /api/v3/crm/write  body { kind: "candidate" | "note" | "state", person: { id, name?, linkedin?, emails?, ... }, fields: { <key>: <value> }, leftOut: [<key>] }
        -> { written: true, crmId, key }       the candidate record is written through the connector; key: the record in the copy of the
                                               CRM, by which the page knows them at once, null when the copy could not take them
        -> 409 { exists: true, crmId, key, name }    the CRM already holds this person, or another of the same mailbox: name is as it
                                               has them, and key null until somebody says that it is them
        -> { available: false, reason }        the connector cannot write, or the kind is not one the CRM is written with (note, state)
        -> 422 with the CRM's reason           the CRM did not take the record; with byKey, it refused the key or a permission of it, which is named
        -> 503 with written: false             nothing was written; the message says why
        -> 503                                 the CRM did not say whether it wrote them

   The body is checked first (400 `invalid`, naming the field). A field left out is never in `fields`: a key both in `fields`
   and in `leftOut` is a 400. The written record is the person's name (fields.name, else fields.first and fields.last, else person.name) and the text fields of
   `fields`; the record's id is the connector's crmId. person.linkedin and person.emails are by which the CRM is asked whether it knows them; they are written only as fields.
   The write is one person's click after the page shows the record it would create, one at a time for the agency, and puts the person in
   the copy of the CRM (server/app/crm-copy/save-person.ts); it starts no message, no sequence and no send, so a person marked "Do not
   contact" is written as any other.
   Who may call: a signed-in person or the app's own token, else 401 (as state.ts and crm.ts). */

import type { Ctx } from "../../router.ts";
import type { CrmConnector } from "../../../connectors/contracts/crm.ts";
/** What the route uses of the CRM connector. */
export type WriteSource = Pick<CrmConnector, "label" | "sample" | "getPerson" | "writeCandidate" | "writeFields">;
import { z } from "zod";
import { crmInUse } from "../../crm-copy/engine.ts";
import { type SavingCrm, savePerson } from "../../crm-copy/save-person.ts";
import { faultOf } from "../../db/database.ts";
import { resolveCaller } from "../../identity/caller.ts";
import { bodyOf } from "../_body.ts";
import { crmMode } from "../../../../src/contracts/crm-connector.ts";

const PATH = "/api/v3/crm/write";
export const WRITE_OFF = "Writing to the CRM is switched off on this server";
export const NO_WRITE = "The CRM connector of this installation only reads";
export const KIND_OFF = "Only a candidate record is written to the CRM";
const KINDS = ["candidate", "note", "state"];
const KEY = /^[a-z][a-z0-9_]{0,39}$/i;
const LOG = "[app:v3-crm-write]";

type InUse = { name: string; connector: WriteSource | null };
/** The CRM connector of the installation, with its name (crm-copy/engine.ts). */
const fromSettings = async (): Promise<InUse | null> => {
  const crm = await crmInUse();
  return crm && { name: crm.name, connector: await crm.connector() };
};
let connectorOf: () => Promise<InUse | null> = fromSettings;
/** Tests: the connector the route uses (a function answering it with its name); null puts back the installation's. */
export function wireCrmWriter(fn: (() => Promise<InUse | null>) | null) {
  connectorOf = fn ?? fromSettings;
}

const canWrite = (c: WriteSource): c is WriteSource & SavingCrm["connector"] => typeof c.writeCandidate === "function";

/** { crm, fields } when the CRM connector can write, else { reason }. */
async function writer(
  ctx: Ctx
): Promise<
  | { crm: SavingCrm; mode: "real" | "sample"; fields: readonly string[] | null; reason?: undefined }
  | { crm?: undefined; reason: string }
> {
  let now: InUse | null;
  try {
    now = await connectorOf();
  } catch (e) {
    console.error(
      `${LOG} req=${ctx.requestId} the CRM connector did not load: ${String(faultOf(e).message ?? e).split("\n")[0]}`
    );
    return { reason: WRITE_OFF };
  }
  if (!now?.connector) return { reason: WRITE_OFF };
  const { name, connector } = now;
  if (!canWrite(connector)) return { reason: NO_WRITE };
  const { sample, writeFields = null } = connector;
  return { crm: { name, connector }, mode: sample ? "sample" : "real", fields: writeFields };
}

/** Who calls: their account, null for the app's own token. */
async function caller(ctx: Ctx) {
  const c = await resolveCaller(ctx);
  if (c.via !== "session" && c.via !== "app-token") ctx.fail("unauthenticated", "sign in to write to the CRM");
  if (c.inGroup === false) ctx.fail("forbidden", "this person is outside the group of the app");
  return c.userId;
}

const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
const filledText = (v: unknown) => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);

const PERSON = "person is an object with an id";
const FIELDS = "fields is an object with at least one field";
const LEFT = "leftOut is a list of field keys";
/** The fields a body both sends and leaves out. */
const overlap = (b: unknown): string[] => {
  if (!isObj(b) || !Array.isArray(b.leftOut)) return [];
  const { fields, leftOut } = b;
  return isObj(fields) ? leftOut.filter(k => Object.hasOwn(fields, k)) : [];
};

/** The body of a write to the CRM: the kind of record, the person, the fields to write and the keys left out. */
export const crmWriteBodySchema = z
  .object(
    {
      kind: z.enum(KINDS, { error: `kind is ${KINDS.map(k => `"${k}"`).join(" or ")}` }),
      person: z.custom<{ id: string | number; name?: unknown; linkedin?: unknown; emails?: unknown }>(
        p => isObj(p) && (typeof p.id === "string" || typeof p.id === "number") && String(p.id).trim() !== "",
        { error: PERSON }
      ),
      fields: z
        .record(z.string(), z.unknown(), { error: FIELDS })
        .refine(f => Object.keys(f).length > 0, { error: FIELDS, abort: true })
        .refine(f => Object.keys(f).every(k => KEY.test(k)), {
          error: "a field key is 1 to 40 letters, digits or underscores"
        }),
      leftOut: z.array(z.string({ error: LEFT }).regex(KEY, { error: LEFT }), { error: LEFT }).nullish()
    },
    { error: "the body is an object" }
  )
  .refine(b => overlap(b).length === 0, {
    error: iss => `a field left out is not sent: ${overlap(iss.input).join(", ")}`,
    path: ["leftOut"]
  })
  .transform(b => {
    const left = b.leftOut ?? [];
    return {
      kind: b.kind,
      personId: String(b.person.id).trim(),
      name:
        filledText(b.fields.name) ??
        filledText([b.fields.first, b.fields.last].flatMap(v => filledText(v) ?? []).join(" ")) ??
        filledText(b.person.name),
      linkedin: filledText(b.person.linkedin)?.slice(0, 500) ?? null,
      emails: Array.isArray(b.person.emails) ? b.person.emails.flatMap(m => filledText(m) ?? []) : [],
      fields: Object.fromEntries(
        Object.entries(b.fields).flatMap(([k, v]) => {
          const t = filledText(v);
          return t ? [[k, t.slice(0, 500)]] : [];
        })
      ),
      n: Object.keys(b.fields).length,
      left: left.length
    };
  });
export type CrmWriteBody = z.infer<typeof crmWriteBodySchema>;

const keyRefused = (missing: string[]) =>
  missing.length
    ? `the key needs ${missing.length === 1 ? "one more permission" : `${missing.length} more permissions`}: ${missing.join(", ")}`
    : "the CRM refused the key";

export const routes = [
  {
    method: "GET",
    path: PATH,
    handler: async (ctx: Ctx) => {
      await caller(ctx);
      const w = await writer(ctx);
      return {
        mode: w.crm ? w.mode : crmMode(),
        enabled: Boolean(w.crm),
        reason: w.crm ? null : w.reason,
        fields: w.crm ? w.fields : null
      };
    }
  },
  {
    method: "POST",
    path: PATH,
    handler: async (ctx: Ctx) => {
      const by = await caller(ctx);
      const req = await bodyOf(ctx, crmWriteBodySchema);
      if (req.kind !== "candidate") {
        console.info(
          `${LOG} req=${ctx.requestId} ${req.kind}: ${req.n} fields, not written (only a candidate record is written)`
        );
        return { available: false, reason: KIND_OFF };
      }
      const { personId, name, linkedin, emails, fields } = req;
      if (!name) return ctx.fail("invalid", "a candidate record has a name (fields.name or person.name)", "fields");
      const w = await writer(ctx);
      if (!w.crm) {
        console.info(
          `${LOG} req=${ctx.requestId} ${req.kind}: ${req.n} fields, ${req.left} left out, not written (the connector cannot write)`
        );
        return { available: false, reason: w.reason };
      }
      const end = await savePerson(ctx.db, w.crm, { personId, name, linkedin, emails, fields }, by);
      console.info(
        `${LOG} req=${ctx.requestId} candidate: ${Object.keys(fields).length} fields, ${req.left} left out, ${end.kind}`
      );
      const no = (status: number, code: string, message: string, more: object = {}) => {
        ctx.json(status, { error: { code, message, field: null }, ...more });
        return null;
      };
      switch (end.kind) {
        case "written":
          return { written: true, crmId: end.crmId, key: end.key };
        case "held":
          ctx.json(409, { exists: true, crmId: end.crmId, key: end.key, name: end.name });
          return null;
        case "refused":
          return ctx.fail("refused", `the CRM did not take the record: ${end.reason}`);
        case "key-refused":
          return no(422, "refused", keyRefused(end.missing), { byKey: true });
        case "not-written":
          return no(503, "unavailable", end.why, { written: false });
        case "maybe":
          return no(503, "unavailable", "the CRM did not say whether it took the person");
      }
    }
  }
];
