/* Actions change-name and rename-team: a member's own name, and a team lead's own team. Whose name it is comes from the
   session, never from the request. */
import type { TeamArgs, TeamLaneInput } from "../types.ts";
import { REMOVED_KIND } from "../../identity/invitations.ts";
import { change, refuse } from "./write.ts";

export async function changeName({ tx, me, input }: TeamArgs<TeamLaneInput<"change-name">>) {
  /* a need names its owner (need-owner.ts): two people of one name would each have the needs of the other */
  const { rows } = await tx.query(
    "select 1 from member where lower(name) = lower($1) and id <> $2 and identity_kind <> $3 limit 1",
    [input.name, me.member.id, REMOVED_KIND]
  );
  if (rows.length) throw refuse("conflict", "Someone else here has this name already.", "name");
  await tx.query("update member set name = $1 where id = $2", [input.name, me.member.id]);
  return { changes: [change("member", me.member.id, "name", me.member.name, input.name)], touched: [] };
}

export async function renameTeam({ tx, me, input }: TeamArgs<TeamLaneInput<"rename-team">>) {
  await tx.query("update team set name = $1 where id = $2", [input.name, me.team.id]);
  return { changes: [change("team", me.team.id, "name", me.team.name, input.name)], touched: [] };
}
