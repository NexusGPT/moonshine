/* Action reset-password: a team lead makes a one-time code for a member of their own team who forgot their password. The
   member types it on the Welcome page and chooses a new password; until then the old one keeps working, and then every
   session of the account ends. The code is answered once (once.code) and kept hashed.
   Nobody gets one for themselves (a session left open would then change the password without the current one), and only an
   administrator gets one for an administrator: whoever holds the code can sign in as that person. */

import type { TeamArgs, TeamLaneInput } from "../types.ts";
import type { Rows } from "../../db/database.ts";
import { change, refuse } from "./write.ts";
import { memberOfMyTeam } from "./scope.ts";
import { IDENTITY_KIND } from "../../db/index.ts";
import { resetCode } from "../../identity/team-access.ts";

export const OWN_PASSWORD = "Change your own password from the account menu.";
export const ADMINISTRATORS_ONLY = "Only an administrator can reset the password of an administrator.";
export const NO_PASSWORD = "This person has no password in this app.";

export async function resetPassword({ tx, me, input }: TeamArgs<TeamLaneInput<"reset-password">>) {
  const b = await memberOfMyTeam(tx, me, input.memberId);
  if (b.id === me.member.id) throw refuse("conflict", OWN_PASSWORD, "memberId");
  const { rows }: Rows<{ id: string; accountId: string; administrator: boolean }> = await tx.query(
    `select m.id, u.id as account_id, u.administrator
       from member m join "user" u on u.id = m.identity
      where m.identity_kind = $1 and m.id = any($2)`,
    [IDENTITY_KIND, [b.id, me.member.id]]
  );
  const them = rows.find(r => r.id === b.id);
  if (!them) throw refuse("conflict", NO_PASSWORD, "memberId");
  if (them.administrator && !rows.find(r => r.id === me.member.id)?.administrator)
    throw refuse("forbidden", ADMINISTRATORS_ONLY, "memberId");
  const once = await resetCode(them.accountId);
  if (!once) throw refuse("conflict", NO_PASSWORD, "memberId");
  console.log(`[app:team] reset-password: member ${me.member.id} made a code for member ${b.id}`);
  return { changes: [change("member", b.id, "password", null, "code made")], touched: [b.id], once };
}
