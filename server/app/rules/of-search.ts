/* The team's rules of contact as a people search asks them for its need (routes/v3/people-run.ts, schedule/searches.ts, found/known.ts):
   the companies nobody is recruited from, which the search service may leave out before anybody is paid for, and why somebody it found is
   not offered. The rules know a person by addresses that are for display alone (crm-copy/person-linkedin.ts): a search gets the reason,
   never what it was known by. */
import type { Criteria } from "../../connectors/contracts/people-search.ts";
import { clientOf } from "../../../src/at-client.ts";
import type { Queryable } from "../db/database.ts";
import { contactRules } from "../routes/v3/similar.ts"; /* at call time only: it imports people-run.ts, which imports this file */

export async function rulesOfSearch(db: Queryable, needId: string | null, now: Date) {
  const rules = await contactRules(db, now);
  return {
    companies: rules.companies(needId),
    why: (p: Parameters<typeof rules.refusal>[0]) => rules.refusal(p, null, needId)
  };
}

/** The criteria with these companies left out as well, after those the search itself leaves out. */
export function leavingOut(c: Criteria, companies: string[]): Criteria {
  if (!companies.length) return c;
  const comp = c.fields?.comp ?? { inc: [], exc: [], range: null };
  return { ...c, fields: { ...c.fields, comp: { ...comp, exc: [...new Set([...comp.exc, ...companies])] } } };
}

/** Why a search for people who work now at companies the team does not recruit from, and at no other, would find nobody; null for any other. */
export async function findsNobody(db: Queryable, { fields }: Criteria, needId: string | null) {
  const { inc = [], when = "" } = fields?.comp ?? {};
  if (!inc.length || when === "past" || when === "any") return null;
  const { companies } = await rulesOfSearch(db, needId, new Date());
  return inc.every(x => clientOf([x], companies))
    ? `Your team does not recruit from ${new Intl.ListFormat("en").format(inc)}, so this search can find nobody. Search another company, or change the list on the Team page.`
    : null;
}
