/* Who may come in: the part of the identity behind the team actions of the hardening.
   The doors are the team actions (routes/team/member.ts through routes/team/_action.ts):
     add-member with an e-mail   -> its answer carries once: { code, days }, the invitation's one-time code, in that
                                    answer only (kept hashed; identity/invitations.ts). The same e-mail added again by
                                    the same team answers a new code; the old one dies.
     withdraw-invitation         -> the code no longer works (usecases/team/withdraw-invitation.ts).
     remove-member               -> the member row is closed in the action's transaction; after the commit, endAccount
                                    below asks the sign-in connector to end the account's sessions at once and delete the
                                    account (usecases/team/remove-member.ts). The answer carries ended: <sessions>.
     reset-password              -> once: { code, hours }, the one-time code with which a member chooses a new password on
                                    the Welcome page (usecases/team/reset-password.ts); its hash is kept by the connector.
   A recruiter: 403 by the action's role check; a team lead of another team: 403 (usecases/team/scope.ts). */

import { newCode, normCode } from "./invitations.ts";
import { signInInUse } from "./signin.ts";

export const RESET_HOURS = 24;
/** A code with which this account chooses a new password, or null when the sign-in in use keeps no password of it. */
export async function resetCode(accountId: string) {
  const code = newCode();
  const made = await signInInUse()?.connector.resetCode?.({ accountId, code: normCode(code), hours: RESET_HOURS });
  return made ? { code, hours: RESET_HOURS } : null;
}

/** The sign-in connector's endAccount, when the connector in use offers one (the local sign-in): { ended }. */
export async function endAccount(accountId: string) {
  const c = signInInUse()?.connector;
  if (!c || typeof c.endAccount !== "function") return { ended: 0 };
  const r = await c.endAccount({ accountId });
  return { ended: r?.ended ?? 0 };
}
