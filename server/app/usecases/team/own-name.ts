/* Somebody invited goes by the name they typed when they signed up. The invitation held a guess from their e-mail ("n.valder@" reads
   as "N Valder"), and the needs shared with them name their owner by it, so those go with them (public/app/ui/need-owner.ts). */
import type { Queryable, Rows } from "../../db/database.ts";
import { newNameInputSchema } from "../../../../src/contracts/screens/api-team.ts";
import { REMOVED_KIND } from "../../identity/invitations.ts";
import { updateDoc } from "../../schedule/docs.ts";

/* a need names its owner: a name somebody here has already stays theirs, and the guess stands */
const FREE_SQL = `select m.name from member m where m.id = $1 and not exists (select 1 from member o
  where lower(o.name) = lower($2) and o.id <> m.id and o.identity_kind <> '${REMOVED_KIND}')`;

export async function goByOwnName(
  db: Queryable,
  memberId: string,
  { name, email }: { name: string | null; email: string }
) {
  const typed = newNameInputSchema.safeParse({ name: name ?? "" }).data?.name;
  /* a sign-in that was given no name answers the first part of the e-mail */
  if (!typed || typed === email.split("@")[0]) return;
  const { rows }: Rows<{ name: string }> = await db.query(FREE_SQL, [memberId, typed]),
    guess = rows[0]?.name;
  if (!guess || guess === typed) return;
  const [a = "", b = ""] = typed.split(/\s+/);
  await updateDoc(db, "x.needs", V => {
    const theirs = (Array.isArray(V) ? V : V.d).flatMap(n => n?.own ?? []).filter(o => o?.n === guess);
    for (const o of theirs) Object.assign(o, { n: typed, i: `${a[0] ?? ""}${b[0] ?? ""}`.toUpperCase() });
    return theirs.length ? V : null;
  });
  await db.query("update member set name = $2 where id = $1", [memberId, typed]);
}
