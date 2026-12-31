/* What a need asks for, as an outside service that searches or writes to people for it is told: its lines under the marks of the card "What
   matters for this hire?", and its client. The need keeps the ids of its criteria (cr.ids); their words are in x.spec, as the Criteria
   screen writes them: _add holds each criterion, and <id>.my what a person changed in it. */

import type { Queryable, Rows } from "../db/database.ts";
import type { Wanted } from "../../connectors/contracts/people-search.ts";
import type { CritSpec } from "../../../src/screen-types-answers.ts";
import type { JobNeed } from "./stored-docs.ts";
import { faultOf } from "../db/database.ts";

const LINES = 20,
  LONGEST = 500;
const str = (v: unknown) => String(v ?? "").trim();

export function linesOf(need: JobNeed, spec: CritSpec | null | undefined): Wanted {
  const ids = new Set(need.cr?.ids),
    lines: Wanted = { must: [], important: [], nice: [] };
  for (const c of spec?._add ?? []) {
    if (!c || !ids.has(c.id)) continue;
    const e = spec?.[c.id],
      { name, def, must } = { ...c, ...(e && !Array.isArray(e) ? e.my : null) };
    const said = [name, def || c.what].map(str).filter(Boolean);
    const line = [...new Set(said)].join(": ").slice(0, LONGEST);
    /* no mark reads as nice to have, as the need's page shows it (criteria/sheet.tsx) */
    if (line) lines[must ? "must" : c.importance === "important" ? "important" : "nice"].push(line);
  }
  return lines;
}

/** The lines of the messaging service's role. The job title stands first: a role needs one must-have that is not only years or pay, and a
    need with no criteria has it alone. */
export function roleCriteria(title: string, need: JobNeed, spec: CritSpec | null | undefined) {
  const { must, important, nice } = linesOf(need, spec);
  return {
    mustHaves: [title, ...must].slice(0, LINES),
    ...(important.length ? { important: important.slice(0, LINES) } : {}),
    ...(nice.length ? { niceToHave: nice.slice(0, LINES) } : {})
  };
}

const CLIENT_SQL = `select c.name from crm_opportunity o join crm_company c on c.crm_id = o.company_id and c.removed_at is null
  where o.crm_id = $1 and o.removed_at is null`;
/** The need's client: by the ids of its request in the copy of the CRM, else the one the need names; "" when none. */
export async function clientOf(db: Queryable, need: JobNeed) {
  const id = /^opportunity:(.+)$/.exec(str(need?.boId))?.[1];
  if (id) {
    try {
      const { rows }: Rows<{ name: string | null }> = await db.query(CLIENT_SQL, [id]);
      if (rows.length === 1 && str(rows[0].name)) return str(rows[0].name);
    } catch (e) {
      if (faultOf(e).pgCode !== "42P01" && faultOf(e).code !== "42P01") throw e;
    }
  }
  return str(need?.client);
}
