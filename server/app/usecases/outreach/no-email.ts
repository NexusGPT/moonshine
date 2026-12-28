/* E-mail opt-outs of the CRM, asked right before an e-mail leaves (schedule/sequences.ts). They stop e-mail only: "Do not contact", which
   stops every channel, is a rule of contact (routes/v3/similar.ts). Someone the CRM no longer lists counts too: leaving it is no consent.
   It throws when the database does not answer, and then nothing is sent. */

import { matchLinkSql } from "../../crm-copy/person-linkedin.ts";
import type { Queryable } from "../../db/database.ts";
import { handleSql } from "../../found/identity.ts";

/** Why an e-mail does not go. */
export const OPTED_OUT = "opted out of e-mail in the CRM";

const SQL = `select 1 as out from crm_person b where b.no_email and (b.id = $1::text or ${handleSql(matchLinkSql("b.linkedin_url", "b.id"))} = $2::text
  or exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(b.emails) = 'array' then b.emails else '[]'::jsonb end) e
    where lower(btrim(e)) = any($3::text[]))) limit 1`;

/** Whether the CRM says that this person opted out of e-mail: by their record in it, any of their addresses, or their
    LinkedIn handle, of the CRM or of their file. */
export async function optedOut(
  db: Queryable,
  { crmId, handle, mails }: { crmId: string | number | null; handle: string | null; mails: string[] }
): Promise<boolean> {
  const { rows } = await db.query(SQL, [crmId, handle, mails.map(m => m.trim().toLowerCase()).filter(Boolean)]);
  return rows.length > 0;
}
