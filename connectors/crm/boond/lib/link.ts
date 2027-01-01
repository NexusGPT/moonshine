/* Which way a connection to BoondManager goes, read from its key. The Connect window packs its boxes in one key
   (connectors/_lib/packed-key.ts), the secret last, so that the last 4 characters shown are the secret's:
     direct|<client token>|<user token>|<client key>       BoondManager's own API, with the agency's keys
     nexus|<address>|<tool id>|<credential id>|<Nexus key>   a Nexus tool that covers that API; the address may be empty, where the
                                                           server names one
   A plain key is the Nexus key of a server that holds the two ids itself (CRM_TOOL_ID, CRM_CREDENTIAL_ID). A key that is there and
   does not hold is "broken", and refused at each call: it never brings an invented person. */

import { unpack } from "../../../_lib/packed-key.ts";

export type Link =
  | { kind: "direct"; clientToken: string; userToken: string; clientKey: string }
  | { kind: "nexus"; address: string | null; toolId: string; credentialId: string; key: string }
  | { kind: "server"; key: string | null }
  | { kind: "broken" };

export function linkOf(key: string | null | undefined): Link {
  const given = key?.trim();
  if (!given) return { kind: "server", key: null };
  if (!given.includes("|")) return { kind: "server", key: given };
  const values = (count: number) => (unpack(given, count) ?? []).map(v => v.trim());
  const [direct, clientToken, userToken, clientKey] = values(4);
  if (direct === "direct" && clientToken && userToken && clientKey)
    return { kind: "direct", clientToken, userToken, clientKey };
  const [nexus, address, toolId, credentialId, secret] = values(5);
  if (nexus === "nexus" && toolId && credentialId && secret)
    return { kind: "nexus", address: address || null, toolId, credentialId, key: secret };
  return { kind: "broken" };
}
