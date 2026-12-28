/* Use case: a person of the team records that somebody asked not to be written to again (stop: true, with what they said), or lifts it
   (stop: false, with why). The record is outreach/do-not-write.ts; recording it also stops them in every sequence, as their own reply does. */
import type { MessagingConnector } from "../../../connectors/contracts/messaging.ts";
import { faultOf, type Database } from "../../db/database.ts";
import { handleOf } from "../../found/identity.ts";
import { saidNo } from "../../schedule/messaging-events.ts";
import { keyOf, liftRefusal, refuseFor } from "../outreach/do-not-write.ts";
import { InboxError } from "./receive-message.ts";

export async function stopPerson(
  { db, messaging }: { db: Database; messaging: Pick<MessagingConnector, "allowAgain" | "removePerson"> },
  {
    person,
    name,
    stop,
    why,
    by,
    at
  }: { person: string; name: string | null; stop: boolean; why: string; by: string; at: string }
) {
  const id = keyOf(person);
  if (!id)
    throw new InboxError(
      "invalid",
      "Not saved: this names nobody of the app. Reload the page and try again.",
      "person"
    );
  const change = (field: string, after: unknown) => ({ record: "person", id, field, before: null, after });
  if (stop) {
    const record = await refuseFor(db, person, { name, at, words: why, by });
    if (!record) throw new InboxError("conflict", "Nobody writes to this person already.", "person");
    await saidNo(db, messaging, handleOf({ url: person }));
    return { changes: [change("record", record)] };
  }
  let lifted: Awaited<ReturnType<typeof liftRefusal>>;
  try {
    lifted = await liftRefusal({ db, messaging }, { person, by, why, at });
  } catch (e) {
    if (faultOf(e).name !== "ConnectorError") throw e;
    throw new InboxError(
      "unavailable",
      "Not lifted: the messaging service did not answer. Try again in a few minutes.",
      null
    );
  }
  if (!lifted) throw new InboxError("not-found", "Nothing to lift: reload the page.", "person");
  return {
    changes: [change("record", lifted.record), ...(lifted.service === "kept" ? [change("service", "kept")] : [])]
  };
}
