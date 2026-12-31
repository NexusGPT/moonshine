/* The test of a connection made in the window (connect.test): connected once the three lists the copy reads can be read, and the agency
   has a state for an open need. It reads the user, one record of each list and the agency's states: five calls, as BoondManager counts
   them by the month. A right that is missing does not end it, so that every one is named; anything else does, and is what is told. */

import { z } from "zod";
import type { ConnectTestFailed, ConnectTestOutput } from "../../../../server/connectors/contracts/_shapes.ts";
import { codeOf, ConnectorError, messageOf } from "../../../../server/connectors/errors.ts";
import { asText, raw, records, str } from "../../../_lib/outside.ts";
import type { Json } from "./call.ts";
import { rightOf } from "./direct.ts";
import type { Codes } from "./states.ts";

/** What the copy cannot know when no state of the agency says it. connect-window.js has the words. */
const DO_NOT_CONTACT = "Do not contact";
const LISTS = ["searchCandidates", "searchCompanies", "searchOpportunities"];
const NAME_MAX = 120;

const user = z
  .object({ relationships: z.object({ agency: z.object({ data: z.object({ id: raw }) }) }) })
  .transform(u => asText(u.relationships.agency.data.id));
const named = z.object({ name: str }).catch({});

/** The agency of the user the key acts for; undefined when BoondManager does not say. */
function agencyOf({ data, included }: { data: Json; included: Json[] }) {
  const id = user.safeParse(data).data;
  const agency = records(included).find(r => r.type === "agency" && asText(r.id) === id);
  const name = named.parse(agency?.attributes).name?.trim();
  /* never in the middle of a character written as two */
  return name?.slice(0, NAME_MAX).replace(/[\uD800-\uDBFF]$/, "") || undefined;
}

export function failureOf(e: unknown): ConnectTestFailed {
  const word = codeOf(e);
  const code =
    word === "refused" || word === "rate-limited" || word === "invalid"
      ? word
      : word === "not-found"
        ? "invalid"
        : "unavailable";
  const { retryAfter = undefined, mark = undefined } = e instanceof ConnectorError ? e : {};
  return {
    state: "failed",
    code,
    reason: messageOf(e),
    /* the window counts a wait down with its button locked. At the end of the month's calls that would be hours, and an agency can buy more */
    ...(retryAfter && !mark ? { retryAfter } : {}),
    ...(mark ? { mark } : {})
  };
}

export async function testLink({
  ask,
  codes
}: {
  ask: (action: string, input: { [name: string]: unknown }) => Promise<{ data: Json; included: Json[] }>;
  codes: (first?: boolean) => Promise<Codes>;
}): Promise<ConnectTestOutput> {
  const missing: string[] = [],
    read: string[] = [];
  try {
    const account = agencyOf(await ask("getApplicationCurrentUser", {}));
    for (const list of LISTS) {
      const right = rightOf(list) ?? list;
      try {
        await ask(list, { page: 1, maxResults: 1 });
        read.push(right);
      } catch (e) {
        if (!(e instanceof ConnectorError) || !e.missing) throw e;
        missing.push(right);
      }
    }
    if (missing.length)
      return {
        state: "failed",
        code: "refused",
        reason: `BoondManager did not give this user: ${missing.join(", ")}`,
        missing,
        read
      };
    const { open, doNotContact } = await codes(true);
    if (!open.length)
      return {
        state: "failed",
        code: "invalid",
        reason: "BoondManager marks no opportunity state as active: name the open ones in the setting open_states",
        mark: "open-states"
      };
    return {
      state: "connected",
      ...(account ? { account } : {}),
      ...(doNotContact ? {} : { hidden: [DO_NOT_CONTACT] })
    };
  } catch (e) {
    return failureOf(e);
  }
}
