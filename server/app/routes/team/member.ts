/* Routes: add a pending member to the partner's team (J12.5), with either role; withdraw a pending invitation, remove a
   member, let one choose a new password and change a member's role (usecases/team/withdraw-invitation.ts, remove-member.ts,
   reset-password.ts, change-role.ts); a member's own
   name and the name of the team (usecases/team/rename.ts). */
import { actionRoute } from "./_action.ts";
import { addMember } from "../../usecases/team/add-member.ts";
import { withdrawInvitation } from "../../usecases/team/withdraw-invitation.ts";
import { removeMember } from "../../usecases/team/remove-member.ts";
import { resetPassword } from "../../usecases/team/reset-password.ts";
import { changeRole } from "../../usecases/team/change-role.ts";
import { changeName, renameTeam } from "../../usecases/team/rename.ts";

export const routes = [
  actionRoute("add-member", addMember),
  actionRoute("withdraw-invitation", withdrawInvitation),
  actionRoute("remove-member", removeMember),
  actionRoute("reset-password", resetPassword),
  actionRoute("change-role", changeRole),
  actionRoute("change-name", changeName),
  actionRoute("rename-team", renameTeam)
];
