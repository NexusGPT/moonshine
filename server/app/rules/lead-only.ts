/* Which rules of contact only a team lead changes: the daily limits, the wait, the companies nobody is recruited from, the agency's own among them, who may write next, and who
   scores the people of a need. The rest of
   the "x.team" document (a person brought back for a need, with the reason) is any member's. */
import type { Queryable } from "../db/database.ts";
import { readPersonByIdentity } from "../identity/person-query.ts";
import { ROLE_PARTNER } from "../identity/constants.ts";
import { LIMITS } from "../schedule/sequences.ts"; /* used at call time only: sequences.ts reaches this folder */
import { rulesIn } from "./contact-rules.ts";
import { ANYONE } from "./who-next.ts";

/** The rules a lead decides, as one text; a rule never saved reads as its first value, which every page writes along (screen-team.ts R0). */
function decided(value: unknown) {
  const r = rulesIn(value) ?? {},
    lim = { ...LIMITS, ...(r.lim && typeof r.lim === "object" ? r.lim : {}) };
  return JSON.stringify([
    lim.inv,
    lim.msg,
    lim.inm,
    lim.mail,
    r.wait ?? null,
    r.cliEdited === true ? r.clients : null,
    r.agency || null,
    r.who ?? ANYONE,
    r.free ?? 2,
    r.scoredBy === "criteria"
  ]);
}
export const rulesChange = (stored: unknown, value: unknown) => decided(stored) !== decided(value);

/** Whether this caller leads a team; the app's own token, which is nobody, may write what it always could. */
export const isLead = async (db: Queryable, userId: string | null) =>
  !userId || (await readPersonByIdentity(db, userId)).role === ROLE_PARTNER;
