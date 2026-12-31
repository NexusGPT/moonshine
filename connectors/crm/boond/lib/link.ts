/* Which way a connection to BoondManager goes, read from its key. The Connect window packs its boxes in one key
   (connectors/_lib/packed-key.ts), the secret last, so that the last 4 characters shown are the secret's:
     direct|<client token>|<user token>|<client key>       BoondManager's own API, with the agency's keys
     nexus|<tool id>|<credential id>|<Nexus key>           a Nexus tool that covers that API
   A plain key is the Nexus key of a server that holds the two ids itself (CRM_TOOL_ID, CRM_CREDENTIAL_ID). A key that is there and
   does not hold is "broken", and refused at each call: it never brings an invented person. */

import { unpack } from "../../../_lib/packed-key.ts";

export type Link =
  | { kind: "direct"; clientToken: string; userToken: string; clientKey: string }
  | { kind: "nexus"; toolId: string; credentialId: string; key: string }
  | { kind: "server"; key: string | null }
  | { kind: "broken" };

export function linkOf(key: string | null | undefined): Link {
  const given = key?.trim();
  if (!given) return { kind: "server", key: null };
  if (!given.includes("|")) return { kind: "server", key: given };
  const [way, first, second, secret] = (unpack(given, 4) ?? []).map(v => v.trim());
  if (!first || !second || !secret) return { kind: "broken" };
  if (way === "direct") return { kind: "direct", clientToken: first, userToken: second, clientKey: secret };
  if (way === "nexus") return { kind: "nexus", toolId: first, credentialId: second, key: secret };
  return { kind: "broken" };
}
