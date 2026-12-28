/* The checks on one person before a message goes to them. `p` is the person alias; `team` is the placeholder of the calling statement.
   - rule: the newest rule of contact on the person (firm, or the caller's team), or on the client
     the person works for now (an experience with no end date whose company is the client's name).
   - refusal: the person asked not to be written to again, and nobody lifted it (do-not-write.ts). */

import type { Refusal } from "./do-not-write.ts";

export const ruleSql = (p: string, team: string) => `(select json_build_object('reason', r.reason, 'scope', r.scope)
  from rule_of_contact r
  where (r.scope = 'firm' or r.team_id = ${team})
    and ((r.target->>'kind' = 'person' and r.target->>'personId' = ${p}.id)
      or (r.target->>'kind' = 'client' and exists (
        select 1 from client c, jsonb_array_elements(${p}.experiences) e
        where c.id = r.target->>'clientId' and e->>'endDate' is null and lower(e->>'company') = lower(c.name))))
  order by r.at desc, r.id limit 1)`;

/** The newest rule of contact on a person (ruleSql). */
export type RuleOfContact = { reason: string; scope: string };

/** The block of one person: the reason a draft is refused, or null. */
export function blockOf(rule: RuleOfContact | null, refusal: Refusal | null, say: typeof import("./constants.ts").SAY) {
  if (rule) return { kind: "rule of contact", label: say.doNotContact(rule.reason) };
  if (refusal && !refusal.lifted) return { kind: "said no", label: say.saidNo(refusal.at.slice(0, 10)) };
  return null;
}
