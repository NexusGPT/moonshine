/* Use case: hand a conversation to a colleague who can sign in (hand-thread): from then on it stands in their Inbox too (read-sql.ts
   VISIBLE_THREADS), and it stays in the one of its account, which alone can answer in it (reply-message.ts). Only the thread's
   owner, or the holder of its account, may hand it on. After the write: record.changed, to both. */
import type { Queryable, Rows } from "../../db/database.ts";
import type { Publish } from "../types.ts";
import { InboxError } from "./receive-message.ts";
import { NOT_YOURS_THREAD } from "./constants.ts";
import { PENDING_KIND, REMOVED_KIND } from "../../identity/invitations.ts";

export async function handThread(
  { db, publish }: { db: Queryable; publish: Publish },
  { memberId, threadId, to }: { memberId: string; threadId: string; to: string }
) {
  const { rows }: Rows<{ before: string | null; mine: boolean; there: boolean; done: number }> = await db.query(
    `with prev as (select t.id, t.owner_member_id, coalesce(t.owner_member_id = $2 or c.member_id = $2, false) as mine,
                          exists (select 1 from member where id = $3 and identity_kind not in ('${PENDING_KIND}', '${REMOVED_KIND}')) as there
                     from thread t left join connection c on c.id = t.connection_id where t.id = $1),
          done as (update thread t set owner_member_id = $3 from prev where t.id = prev.id and prev.mine and prev.there returning t.id)
     select prev.owner_member_id as before, prev.mine, prev.there, (select count(*)::int from done) as done from prev`,
    [threadId, memberId, to]
  );
  const t = rows[0];
  if (!t) throw new InboxError("not-found", "This conversation is not in your Inbox.", "threadId");
  if (!t.mine) throw new InboxError("forbidden", NOT_YOURS_THREAD, "threadId");
  if (!t.there) throw new InboxError("not-found", "This colleague cannot sign in here any more.", "to");
  for (const id of new Set([memberId, to]))
    publish(id, {
      event: "record.changed",
      payload: { record: "thread", id: threadId, screens: ["inbox", "candidate-conversation"] }
    });
  return { changes: [{ record: "thread", id: threadId, field: "ownerMemberId", before: t.before, after: to }] };
}
