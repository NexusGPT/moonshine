/* Saves a person of the app to the CRM, once for the whole agency: looks for them, has the CRM write them, and puts them in the copy, so
   that every page says "In the CRM" without a new copy.

   One at a time, under a lock of the database. A CRM finds a new record by search only seconds after it was made, so a second click or a
   colleague's waits, then finds the person in the copy, where the first one put them.

     kind         what came of it
     written      the CRM made the record
     held         it had them already, and nothing was written
     refused      it did not take the record; reason: why, in the connector's words
     key-refused  it refused the key, or a permission of it (missing: their names in the CRM)
     not-written  it was not asked to write, or said no; why: in plain words
     maybe        it was asked to write and did not say whether it did. The next try looks for them first

   Once the CRM has them, that is the answer: when the app cannot put them in its copy, the next copy does. */

import { z } from "zod";
import type { CrmConnector } from "../../connectors/contracts/crm.ts";
import contract, { EMAILS_ASKED, person as personShape } from "../../connectors/contracts/crm.ts";
import { faultOf, type Rows } from "../db/database.ts";
import { forgetIndex } from "../match/store.ts";
import { personRow, REASON, upsertSql } from "./contract-copy.ts";
import { checkPeople, sayTheSame } from "./doubles.ts";
import { forgetKept, SAVED_KEY } from "./read/kept.ts";
import { PERSON } from "./record-ids.ts";
import { type Database, ensureCrmCopy } from "./schema.ts";
import { prefixOf } from "./sources.ts";

/** The CRM in use, with its name in the settings: a line of the copy carries it. */
export type SavingCrm = { name: string; connector: Pick<CrmConnector, "getPerson"> & Writes };
type Writes = { writeCandidate: NonNullable<CrmConnector["writeCandidate"]> };
/** Whom to save. linkedin, emails: by which the CRM may know them, written only when they are among the fields. */
export type Saving = {
  personId: string;
  name: string;
  linkedin: string | null;
  emails: string[];
  fields: { [key: string]: string };
};
/** key: their record in the copy, null when the app could not put them there. */
export type SaveEnd =
  | { kind: "written" | "held"; crmId: string; key: string | null }
  | { kind: "refused"; reason: string }
  | { kind: "key-refused"; missing: string[] }
  | { kind: "not-written"; why: string }
  | { kind: "maybe" };

export const SAVE_LOCK = 726650105;
/** Less than the longest statement (db/database.ts), so that the wait ends with its own error. */
const LOCK_WAIT_MS = 8000;
const LOCK_NOT_GIVEN = "55P03";
const LOG = "[app:save-person]";

/* Only the one whose turn it is holds a connection while it waits for the lock: ten who wait would hold every one of the pool. */
let turn: Promise<unknown> = Promise.resolve();
function inTurn<T>(save: () => Promise<T>): Promise<T> {
  const mine = turn.then(save);
  turn = mine.catch(() => undefined);
  return mine;
}

/** `by`: the account of who saves them, null for the app's own token. */
export const savePerson = (db: Database, crm: SavingCrm, who: Saving, by: string | null): Promise<SaveEnd> =>
  inTurn(async () => {
    const done: { end: SaveEnd } = { end: { kind: "not-written", why: "the app's database did not answer" } };
    try {
      await ensureCrmCopy(db);
      /* this connection holds the lock and does nothing else: a step that fails cannot undo it, nor the lock a step */
      await db.transaction(async lock => {
        await lock.query("select set_config('lock_timeout', $1, true), pg_advisory_xact_lock($2)", [
          `${LOCK_WAIT_MS}ms`,
          SAVE_LOCK
        ]);
        done.end = await save(db, crm, who, by);
      });
    } catch (e) {
      const { code, pgCode } = faultOf(e);
      console.error(`${LOG} the lock failed: ${pgCode ?? code ?? "error"}`);
      if (pgCode === LOCK_NOT_GIVEN) done.end = { kind: "not-written", why: "another person is still being saved" };
    }
    return done.end;
  });

const ADDRESS = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
/** The e-mails they are known by, each once, the one to write first. As many as the finder of duplicates takes (doubles.ts). */
function mailsOf({ emails, fields }: Saving) {
  const known = new Map<string, string>();
  for (const mail of [fields.email ?? "", ...emails]) {
    const same = mail.toLowerCase();
    if (mail.length <= 200 && ADDRESS.test(mail) && !known.has(same)) known.set(same, mail);
  }
  return [...known.values()].slice(0, 10);
}

type Person = z.output<typeof personShape>;
type Searched = Parameters<typeof sayTheSame>[1];

async function save(db: Database, crm: SavingCrm, who: Saving, by: string | null): Promise<SaveEnd> {
  const { personId, name, linkedin, fields } = who,
    mails = mailsOf(who);
  /* as the pages ask who somebody is (public/app/ui/crm-links.ts) */
  const searched: Searched = {
    ref: personId.slice(0, 80),
    name: null,
    linkedin,
    mails,
    employer: null
  };
  let there: Person | null;
  try {
    there = await inTheCopy(db, crm, searched, by);
  } catch (e) {
    return failed(e, false);
  }
  let out = { crmId: there?.id ?? "", created: false };
  if (!there)
    try {
      out = contract.functions.writeCandidate.output.parse(
        await crm.connector.writeCandidate({
          personId,
          name,
          ...(linkedin ? { linkedin } : {}),
          ...(mails.length ? { emails: mails.slice(0, EMAILS_ASKED) } : {}),
          fields
        })
      );
    } catch (e) {
      return failed(e, true);
    }
  let key: string | null = null;
  try {
    key = await keep(db, crm, searched, there ?? (await crm.connector.getPerson({ id: out.crmId })), by);
  } catch (e) {
    console.error(`${LOG} the CRM has the person, and the copy waits for the next one: ${faultOf(e).code ?? "error"}`);
  }
  return { kind: out.created ? "written" : "held", crmId: out.crmId, key };
}

/** The person as the CRM gives them now, when the copy has them; null when it does not, or when the CRM no longer has the record. */
async function inTheCopy(db: Database, crm: SavingCrm, searched: Searched, by: string | null): Promise<Person | null> {
  const [{ links }] = (await checkPeople(db, [searched], by)).results;
  const {
    rows: [line]
  }: Rows<{ key: string; id: string }> = await db.query(
    `select id as key, raw_list ->> 'id' as id from crm_person
     where id = any($1::text[]) and removed_at is null and raw_list ->> 'connector' = $2 order by array_position($1::text[], id) limit 1`,
    [links.map(l => l.id), crm.name]
  );
  if (!line) return null;
  try {
    return await crm.connector.getPerson({ id: line.id });
  } catch (e) {
    if (faultOf(e).code !== "not-found") throw e;
    await db.query("update crm_person set removed_at = now() where id = $1", [line.key]);
    return null;
  }
}

/** The line a copy would write of them, the answer that they are the person of the app, and the time the pages go by. Answers its key. */
async function keep(db: Database, crm: SavingCrm, searched: Searched, given: Person, by: string | null) {
  /* a list holds no history, and neither does the copy: the page asks the CRM for it */
  const person = { ...personShape.strip().parse(given), history: [] };
  const key = await db.transaction(async tx => {
    const row = personRow(person, { connector: crm.name, prefix: await prefixOf(tx, crm.name) });
    if (!PERSON.test(row.id)) throw new Error("no page can ask for this number");
    const { rowCount } = await tx.query(upsertSql("people"), [JSON.stringify([row])]);
    if (!rowCount) throw new Error("the line is another CRM's");
    await sayTheSame(tx, searched, row.id, by);
    await tx.query(
      `insert into app_state (key, value, updated_by) values ($1, '{}'::jsonb, $2)
       on conflict (key) do update set updated_at = clock_timestamp(), updated_by = excluded.updated_by`,
      [SAVED_KEY, by]
    );
    return row.id;
  });
  /* no run of a copy tells these two that a line changed */
  forgetKept(db);
  forgetIndex();
  return key;
}

const facts = z.object({
  code: z.string().catch("internal"),
  message: z.string().catch(""),
  missing: z.array(z.string()).catch([]),
  notSent: z.boolean().catch(false)
});
/** The words by which a CRM says no. After any other one, a write that was asked for may have been made. */
const SAID_NO = new Set(["not-connected", "rate-limited", "busy", "not-found"]);
/** `asked`: the CRM was asked to write them. */
function failed(e: unknown, asked: boolean): SaveEnd {
  const { code, message, missing, notSent } = facts.parse(e);
  console.error(`${LOG} ${asked ? "the write" : "the look"} failed: ${code}`);
  if (code === "refused") return { kind: "key-refused", missing };
  if (asked && code === "invalid") return { kind: "refused", reason: message };
  if (asked && !notSent && !SAID_NO.has(code)) return { kind: "maybe" };
  return { kind: "not-written", why: REASON[code] ?? REASON.internal };
}
