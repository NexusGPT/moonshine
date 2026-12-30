/* The team's rules of contact as a people search asks them for its need (routes/v3/people-run.ts, schedule/searches.ts, found/known.ts):
   the companies nobody is recruited from, which the search service may leave out before anybody is paid for, and why somebody it found is
   not offered. The rules know a person by addresses that are for display alone (crm-copy/person-linkedin.ts): a search gets the reason,
   never what it was known by. */
import type { Queryable } from "../db/database.ts";
import { contactRules } from "../routes/v3/similar.ts"; /* at call time only: it imports people-run.ts, which imports this file */

export async function rulesOfSearch(db: Queryable, needId: string | null, now: Date) {
  const rules = await contactRules(db, now);
  return {
    companies: rules.companies(needId),
    why: (p: Parameters<typeof rules.refusal>[0]) => rules.refusal(p, null, needId)
  };
}
