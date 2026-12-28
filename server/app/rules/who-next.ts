/* "Who may write next" of the team's rules of contact (public/app/ui/screen-team.ts WHO): what a sequence of one member may do with a
   person a colleague's sequence wrote to. Asked by contactRules (routes/v3/similar.ts), so the sequences job and the campaigns
   go by it. A sequence belongs to its owner, whom the server sets (routes/v3/state.ts keepSequences).
   shortcut: a member who left keeps the people they wrote to first under "only the member who wrote first", until a team lead picks
   another choice; read the owner's place in the team here when that is asked. */
import type { StoredRules } from "./contact-rules.ts";

/** One send of a sequence: which, to whom (LinkedIn handle, address lower case) and when. */
export type Send = { seq: string; handle: string | null; to: string; at: number };

export const FIRST_ONLY = 0,
  ANYONE = 1,
  AFTER_QUIET = 2;

/** The team's choice; one never saved, or not readable, is "anyone", which adds nothing to the wait between contacts. */
export function whoNext(rules: StoredRules | null) {
  const who = rules?.who === FIRST_ONLY || rules?.who === AFTER_QUIET ? rules.who : ANYONE,
    months = Number.isInteger(rules?.free) && Number(rules?.free) > 0 ? Number(rules?.free) : 2;
  return { who, months };
}

/** Whether a colleague's sends to this person keep the owner of `sequence` from writing. */
export function heldByColleague(
  sends: Send[],
  ownerOf: Map<string, string>,
  sequence: string | null,
  rule: ReturnType<typeof whoNext>,
  now: Date
) {
  const me = ownerOf.get(sequence ?? "");
  if (!me || rule.who === ANYONE) return false;
  const owned = sends.filter(x => ownerOf.has(x.seq)).sort((a, b) => a.at - b.at);
  if (rule.who === FIRST_ONLY) return !!owned[0] && ownerOf.get(owned[0].seq) !== me;
  const quiet = new Date(now);
  quiet.setUTCMonth(quiet.getUTCMonth() - rule.months);
  return owned.some(x => ownerOf.get(x.seq) !== me && x.at >= quiet.getTime());
}
