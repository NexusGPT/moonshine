/* Who a copy kept although the CRM no longer lists them (contract-copy.ts closeList decides it): how many, a few of their names, and
   their removal, which only an administrator's press makes.

   A press removes exactly the lines its question counted. The question carries a token of those lines; the removal reads them again
   under a lock, and another token removes nobody. While a list of the CRM is empty nobody of it is on hold: a permission or a filter
   is the usual cause, and it is fixed in the CRM. */

import { createHash } from "node:crypto";
import type { CopyState, Held } from "../../../src/contracts/setup.ts";
import type { Rows } from "../db/database.ts";
import { forgetIndex } from "../match/store.ts";
import { LISTS } from "./contract-copy.ts";
import { forgetKept } from "./read/kept.ts";
import type { Database, Queryable } from "./schema.ts";

const NAMES = 3;

/** The lists that can hold somebody back. Open requests close every week, and the last one may: their list says what is so. */
type Kept = "people" | "clients";
/** The lines of one CRM that are not removed; $1 is its name. */
const live = (list: Kept) => `removed_at is null and ${LISTS[list].raw} ->> 'connector' = $1`;
/** Whether the CRM's list held nothing when it was last read to its end; a later copy that read somebody ends that. */
const emptied = (list: Kept) =>
  `coalesce((select progress -> 'objects' -> '${list}' ->> 'read' = '0' from crm_sync_run
     where progress ->> 'connector' = $1 and (progress -> 'objects' -> '${list}' ->> 'whole' = 'true'
       or progress -> 'objects' -> '${list}' ->> 'read' <> '0') order by started_at desc limit 1), false)`;
const held = (list: Kept) => `${live(list)} and missing_since is not null and not ${emptied(list)}`;
const count = (list: Kept, which: string) => `(select count(*)::int from ${LISTS[list].table} where ${which})`;
const KEPT_SQL = `select ${count("people", held("people"))} as people, ${count("clients", held("clients"))} as clients,
  ${count("people", `${live("people")} and ${emptied("people")}`)} as empty_people,
  ${count("clients", `${live("clients")} and ${emptied("clients")}`)} as empty_clients`;

/** What the last copies of this CRM kept, for the state every screen reads: figures only. Nothing to say: no field. */
export async function holdOf(db: Queryable, name: string): Promise<Pick<CopyState, "hold" | "empty">> {
  const {
    rows: [{ people, clients, emptyPeople, emptyClients }]
  }: Rows<{ people: number; clients: number; emptyPeople: number; emptyClients: number }> = await db.query(KEPT_SQL, [
    name
  ]);
  return {
    ...(people || clients ? { hold: { people, clients } } : {}),
    ...(emptyPeople || emptyClients ? { empty: { people: emptyPeople, clients: emptyClients } } : {})
  };
}

type Line = { id: string; name: string };
async function linesHeld(db: Queryable, name: string, lock = "") {
  const people: Rows<Line> = await db.query(
    `select id, concat_ws(' ', first_name, last_name) as name from crm_person
     where ${held("people")} order by id ${lock}`,
    [name]
  );
  const clients: Rows<Line> = await db.query(
    `select crm_id as id, name from crm_company where ${held("clients")} order by crm_id ${lock}`,
    [name]
  );
  return { people: people.rows, clients: clients.rows };
}
const idsOf = (lines: Line[]) => lines.map(l => l.id);
const namesOf = (lines: Line[]) =>
  lines
    .map(l => l.name)
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "en"));
function question({ people, clients }: { people: Line[]; clients: Line[] }): Held {
  return {
    people: people.length,
    clients: clients.length,
    names: [...namesOf(people), ...namesOf(clients)].slice(0, NAMES),
    token: createHash("md5")
      .update(JSON.stringify([idsOf(people), idsOf(clients)]))
      .digest("hex")
  };
}

/** What the question says: how many, three names at most (people first, then clients, by the alphabet), and the token. */
export const heldNames = async (db: Queryable, name: string): Promise<Held> => question(await linesHeld(db, name));

/** What a press did: those the question counted were removed, or others are on hold by now and nobody was. */
export type Removal = { kind: "removed"; people: number; clients: number } | { kind: "changed"; now: Held };
/** Removes the people and clients the token stands for, or nobody. */
export async function removeHeld(db: Pick<Database, "transaction">, name: string, token: string): Promise<Removal> {
  const done = await db.transaction(async (tx): Promise<Removal> => {
    const lines = await linesHeld(tx, name, "for update"),
      now = question(lines);
    if (now.token !== token || !(now.people || now.clients)) return { kind: "changed", now };
    /* by number, not by the mark: a copy may put others on hold at this moment */
    await tx.query("update crm_person set removed_at = now(), missing_since = null where id = any($1::text[])", [
      idsOf(lines.people)
    ]);
    await tx.query("update crm_company set removed_at = now(), missing_since = null where crm_id = any($1::text[])", [
      idsOf(lines.clients)
    ]);
    return { kind: "removed", people: now.people, clients: now.clients };
  });
  if (done.kind === "removed") {
    /* no run of a copy tells these two that its lines changed */
    forgetKept(db);
    forgetIndex();
  }
  return done;
}
