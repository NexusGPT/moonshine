/* People imported from a file whom the CRM lists too: a file is often the CRM's own list, imported before the CRM was connected. Once a
   copy read the CRM whole, the file's line of such a person leaves the lists (removed.ts) and the CRM's stays, for the CRM keeps it
   up to date. The same person is one e-mail and the same names, in any order: a mailbox may be shared. A copy through the contract
   (contract-copy.ts) holds no LinkedIn address, so there is none to compare.

   Whoever the agency works with stays: their needs and messages hang on the line of the file. So does everybody when that is not known,
   and whoever the file marks "No e-mail" or "Do not contact": the CRM's line would not show it. */

import type { Queryable } from "../db/database.ts";
import { inUse } from "./in-use.ts";
import { FILE_SOURCE } from "./sources.ts";

const SQL = `with known as (
    select p.id, p.raw_list ->> 'connector' = '${FILE_SOURCE}' as of_file, string_to_array(nullif(p.name_search, ''), ' ') as words,
      lower(btrim(e)) as mail
    from crm_person p
      cross join lateral jsonb_array_elements_text(case when jsonb_typeof(p.emails) = 'array' then p.emails else '[]'::jsonb end) e
    where p.removed_at is null and p.raw_list ->> 'connector' in ('${FILE_SOURCE}', $1) and btrim(e) <> '')
  update crm_person set removed_at = now() where id <> all($2::text[]) and no_email is not true and not do_not_contact and id in (
    select f.id from known f join known c on c.mail = f.mail
    where f.of_file and not c.of_file and (f.words <@ c.words or c.words <@ f.words))`;

/** Answers how many lines left. */
export async function leaveToCrm(tx: Queryable, connector: string): Promise<number> {
  const { rows } = await tx.query(
    `select 1 as here from crm_person where raw_list ->> 'connector' = '${FILE_SOURCE}' and removed_at is null limit 1`
  );
  if (!rows.length) return 0;
  const used = await inUse(tx).catch(() => null);
  if (!used) return 0;
  return (await tx.query(SQL, [connector, [...used.people]])).rowCount;
}
