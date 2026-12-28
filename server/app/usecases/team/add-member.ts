/* Action add-member (J12.5; outside the shared ACTIONS list, see the handoff): a partner adds a member to their
   own team. Writes member, membership (role member, in force from today) and one member-industry per industry.
   The member is pending until the first sign-in (no preference row, no first sign-in step done).
   Input: exactly one of
     - nexusIdentity: a copy hosted on Nexus; the member row is keyed by that identity (kind IDENTITY_KIND);
     - email: a local installation; the member row IS the pending invitation: identity = the lower-cased e-mail,
       identity_kind PENDING_KIND (server/app/identity/invitations.ts). The sign-in connector lets that e-mail sign up
       with the invitation code (hardening, 9 December 2026), and the first sign-in binds the row to the account.
       The code is made here (identity/invitations.ts issueInvitationCode), kept only hashed, and answered ONCE, in
       once.code of this action's answer (routes/team/_action.ts). The same e-mail added again by the same team: the code is replaced (before: 409
       "This e-mail is already invited."); a pending invitation of another team stays 409, and so is the e-mail of a member's account.
       The undo of an invitation (undoId = the pending member id; before: null): POST /api/actions/withdraw-invitation
       { memberId: undoId }, after which the code no longer works. Without an e-mail, undoId stays null as before. */

import type { TeamArgs, TeamLaneInput } from "../types.ts";
import type { Queryable, Rows } from "../../db/database.ts";
import { insertRecord, newId, change, refuse } from "./write.ts";
import { OWN_TEAM_ONLY } from "./scope.ts";
import { IDENTITY_KIND } from "../../db/index.ts";
import { PENDING_KIND, CODE_DAYS, issueInvitationCode } from "../../identity/invitations.ts";
import { sendOwn, type SendDeps } from "../../identity/own-mail.ts";
import { productName } from "../../../settings/load.ts";

export const ALREADY_INVITED = "This e-mail is already invited.";
const alreadyMember = () =>
  `The person with this e-mail is already a member of ${productName()}. To move them to your team, ask their team lead to remove them first.`;

export type Once = { code: string; days: number; mail?: string };
/* With an e-mail service connected, the invited address gets one e-mail with the code once the invitation is committed, and
   once.mail says "sent" or "failed"; a failed send leaves the invitation as it is. With none, once = { code, days }. */
const sendInvitation = (email: string, { code, days }: Once, deps?: SendDeps) =>
  sendOwn(
    email,
    (address, product) => ({
      subject: `Your invitation to ${product}`,
      text: [
        `You are invited to ${product}.`,
        "",
        `Your one-time code: ${code}`,
        `It works once, for ${days} days.`,
        "",
        `Sign up at ${address}/ with this e-mail address and type the code.`,
        "If you did not expect this e-mail, you can ignore it."
      ].join("\n")
    }),
    "[app:team] add-member: the invitation e-mail",
    deps
  );

/* The answer of an invitation, with the e-mail sent after the commit (once.mail set then: the route passes the same once). */
const mailed = <O extends { once: Once }>(out: O, email: string, deps?: SendDeps) => ({
  ...out,
  afterCommit: async () => {
    const mail = await sendInvitation(email, out.once, deps);
    if (mail) out.once.mail = mail;
  }
});

async function insertPendingMember(
  tx: Queryable,
  { email, name, unit }: { email: string; name: string; unit: string | null }
) {
  const id = newId("member");
  await tx.query(
    "insert into member (id, identity, identity_kind, name, unit, sample) values ($1, $2, $3, $4, $5, false)",
    [id, email, PENDING_KIND, name, unit]
  );
  return { id, name, email };
}

export async function addMember({ tx, me, input, deps }: TeamArgs<TeamLaneInput<"add-member">> & { deps?: SendDeps }) {
  if (input.teamId !== me.team.id) throw refuse("forbidden", OWN_TEAM_ONLY, "teamId");
  let member: { id: string; name: string; email?: string; code?: string };
  if (input.email !== undefined) {
    const email = input.email.trim().toLowerCase();
    /* an account with no member row takes the invitation at its next sign-in (identity/invitations.ts bindInvitation) */
    const held = await tx.query(
      `select 1 from "user" u join member m on m.identity = u.id and m.identity_kind = $1 where lower(u.email) = $2`,
      [IDENTITY_KIND, email]
    );
    if (held.rows.length) throw refuse("conflict", alreadyMember(), "email");
    const taken: Rows<{ id: string; teamId: string }> = await tx.query(
      `select b.id, (select mm.team_id from membership mm where mm.member_id = b.id order by mm.effective_from desc, mm.id desc limit 1) as team_id
         from member b where b.identity_kind = $1 and b.identity = $2 for update`,
      [PENDING_KIND, email]
    );
    if (taken.rows.length) {
      if (taken.rows[0].teamId !== me.team.id) throw refuse("conflict", ALREADY_INVITED, "email");
      const code = await issueInvitationCode(tx, email);
      return mailed(
        {
          changes: [change("member", taken.rows[0].id, "invitation", null, "replaced")],
          undoId: taken.rows[0].id,
          touched: [taken.rows[0].id],
          created: { memberId: taken.rows[0].id },
          once: { code, days: CODE_DAYS }
        },
        email,
        deps
      );
    }
    member = await insertPendingMember(tx, { email, name: input.name, unit: me.member.unit });
    member.code = await issueInvitationCode(tx, email);
  } else {
    const taken = await tx.query("select id from member where identity = $1", [input.nexusIdentity]);
    if (taken.rows.length)
      throw refuse("conflict", `This Nexus identity is already in ${productName()}.`, "nexusIdentity");
    member = await insertRecord(tx, "member", {
      id: newId("member"),
      nexusIdentity: input.nexusIdentity,
      name: input.name,
      unit: me.member.unit,
      sample: false
    });
  }
  const day: Rows<{ d: string }> = await tx.query("select to_char(current_date, 'YYYY-MM-DD') as d");
  const today = day.rows[0].d;
  const mem = await insertRecord(tx, "membership", {
    id: newId("mem"),
    memberId: member.id,
    teamId: me.team.id,
    role: input.role ?? "member",
    effectiveFrom: today,
    sample: false
  });
  const changes = [
    change("member", member.id, "name", null, member.name),
    change("membership", mem.id, "teamId", null, mem.teamId)
  ];
  const seen = new Set();
  for (const word of input.industries) {
    const key = word.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const ind = await insertRecord(tx, "member-industry", {
      id: newId("ind"),
      memberId: member.id,
      industry: word.trim(),
      focus: null,
      sample: false
    });
    changes.push(change("member-industry", ind.id, "industry", null, ind.industry));
  }
  const out = {
    changes,
    undoId: member.code ? member.id : null,
    touched: [member.id],
    created: { memberId: member.id }
  };
  return member.code && member.email
    ? mailed({ ...out, once: { code: member.code, days: CODE_DAYS } }, member.email, deps)
    : out;
}
