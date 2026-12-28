/* Who asked not to be written to: one record per LinkedIn handle, in the shared document x.refusals, so every screen shows it and every
   send is checked against it (routes/v3/similar.ts contactRules, usecases/inbox/reply-message.ts). It holds for good, until a person of the
   team lifts it, and it keeps who said it, when and in which words, then who lifted it and why. Only the server writes it
   (routes/v3/state.ts): the messaging events job from the person's own reply, a teammate through the action set-do-not-write. */

import type { MessagingConnector } from "../../../connectors/contracts/messaging.ts";
import type { Database, Queryable, Rows } from "../../db/database.ts";
import { faultOf } from "../../db/database.ts";
import { handleOfValue, handleSql } from "../../found/identity.ts";
import { forgetSaidNo, recordSaidNo } from "./opt-out-outbox.ts";

export const REFUSALS_KEY = "x.refusals";
export type Refusal = {
  /** the person, as they were named then */
  name: string | null;
  at: string;
  /** what they wrote; from a teammate (by), what that teammate says of it */
  words: string | null;
  /** the teammate who recorded it; none: the person's own reply */
  by?: string;
  lifted?: { at: string; by: string; why: string };
};
const recordSql = (handle: string, holds: string) =>
  `exists (select 1 from app_state v where v.key = '${REFUSALS_KEY}' and v.value->'d' ? ${handle} ${holds})`;
/** SQL: a handle is refused now: its record holds, or a conversation of theirs was closed as said no and has no record yet (one closed
    before records were kept, until keepRefused ran). `handle` is the placeholder of the calling statement. */
export const refusedSql = (
  handle: string
) => `(${recordSql(`${handle}::text`, `and not (v.value->'d'->(${handle}::text)) ? 'lifted'`)}
  or (not ${recordSql(`${handle}::text`, "")} and exists (select 1 from thread t join person p on p.id = t.person_id
    where t.status = 'refused' and not t.sample and ${handleSql("p.profile_url")} = ${handle}::text)))`;

/* the conversations closed as said no that have no record: their last message is the "no" */
const REFUSED_SQL = `select distinct on (p.id) p.profile_url as url, concat_ws(' ', p.first_name, p.last_name) as name, m.at, m.text
  from thread t join person p on p.id = t.person_id left join message m on m.thread_id = t.id and m.direction = 'in'
  where t.status = 'refused' and not t.sample and not p.sample and not ${recordSql(handleSql("p.profile_url"), "")}
  order by p.id, m.at desc nulls last`;
/** Keeps a record for each of them, with their words when a message holds them. */
export async function keepRefused(db: Queryable, now: Date, by: string) {
  const { rows }: Rows<{ url: string | null; name: string; at: string | null; text: string | null }> =
    await db.query(REFUSED_SQL);
  for (const r of rows) {
    const h = handleOfValue(r.url);
    if (h) await keepRefusal(db, h, { name: r.name || null, at: r.at ?? now.toISOString(), words: r.text }, by);
  }
}
/* A person's conversations go with the record: refused, nobody is asked to answer one; lifted, they are open again (and the opt-outs
   job, which reads the refused ones, does not send the person to the service's list once more). */
const threadsTo = (db: Queryable, handle: string, from: "open" | "refused", to: "open" | "refused") =>
  db.query(
    `update thread t set status = $3 from person p
      where p.id = t.person_id and ${handleSql("p.profile_url")} = $1 and t.status = $2 and not t.sample`,
    [handle, from, to]
  );

const PUT = `insert into app_state (key, value, updated_by) values ($1, jsonb_build_object('v', 1, 'd', jsonb_build_object($2::text, $3::jsonb)), $4)
  on conflict (key) do update set value = jsonb_set(app_state.value, array['d', $2::text], $3::jsonb, true), updated_at = now(), updated_by = excluded.updated_by`;
const put = (db: Queryable, handle: string, r: Refusal, by: string) =>
  db.query(PUT, [REFUSALS_KEY, handle, JSON.stringify(r), by]);

/** The record of a handle, lifted or not; null when there is none. */
export async function readRefusal(db: Queryable, handle: string | null): Promise<Refusal | null> {
  if (!handle) return null;
  const { rows }: Rows<{ r: Refusal | null }> = await db.query(
    "select value->'d'->($2::text) as r from app_state where key = $1",
    [REFUSALS_KEY, handle]
  );
  return rows[0]?.r ?? null;
}

/** Keep a refusal: one that holds already keeps its first words, and one said before a teammate lifted it changes nothing. */
export async function keepRefusal(db: Queryable, handle: string, r: Refusal, by = "schedule") {
  const was = await readRefusal(db, handle);
  if (was && (!was.lifted || Date.parse(r.at) <= Date.parse(was.lifted.at))) return false;
  await put(db, handle, r, by);
  return true;
}

/** Say it for a person, from a call or an e-mail: the words are the teammate's. The messaging service is told too (opt-out-outbox.ts). */
export const refuseFor = (db: Pick<Database, "transaction">, url: string, r: Refusal & { by: string }) =>
  db.transaction(async tx => {
    const handle = handleOfValue(url);
    if (!handle || !(await keepRefusal(tx, handle, r, "app"))) return null;
    await threadsTo(tx, handle, "open", "refused");
    await recordSaidNo(tx, { url, why: `said by ${r.by}`, at: r.at });
    return r;
  });

/** Lift a refusal: { record, service }, null when none holds. service "kept": the messaging service will still not write to them, because
    they asked it there themselves. The service is asked first, so one that does not answer leaves everything as it was. */
export async function liftRefusal(
  { db, messaging }: { db: Database; messaging: Pick<MessagingConnector, "allowAgain"> | null },
  { url, by, why, at }: { url: string; by: string; why: string; at: string }
) {
  const handle = handleOfValue(url),
    was = await readRefusal(db, handle);
  if (!handle || !was || was.lifted) return null;
  let service: "allowed" | "kept" | null = null;
  if (typeof messaging?.allowAgain === "function")
    try {
      service = (await messaging.allowAgain({ person: url })).state;
    } catch (e) {
      if (faultOf(e).code !== "not-connected") throw e; /* no key: nothing goes through the service either */
    }
  const record: Refusal = { ...was, lifted: { at, by, why } };
  await db.transaction(async tx => {
    await put(tx, handle, record, "app");
    await threadsTo(tx, handle, "refused", "open");
    await forgetSaidNo(tx, handle);
  });
  return { record, service };
}
