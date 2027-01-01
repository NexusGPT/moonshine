/* The Nexus way of a connection made in the Connect window: execute(action, input) through a Nexus tool that covers BoondManager's
   API, with the tool id, the credential id and the Nexus key that were typed. The address is the one typed, https only, else the
   server's setting (CRM_RELAY_BASE_URL, else NEXUS_BASE_URL); with neither nothing is asked. This repository names no address of its
   own. The server's own key is never used in place of the typed one.

   Of a refusal Nexus tells a status only: its own (nexusStatus), or BoondManager's (toolStatus). */

import { z } from "zod";
import { ConnectorError } from "../../../../../server/connectors/errors.ts";
import {
  BASE_URL_VAR,
  FIRM_BASE_URL_VAR,
  FIRM_KEY_FILE_VAR,
  FIRM_KEY_VAR
} from "../../../../_lib/nexus-client/config.ts";
import { num } from "../../../../_lib/outside.ts";
import { MONTH_WAIT, rightOf, type Run } from "../direct.ts";
import { executeFirmTool } from "./tool-tool.ts";

const CREATES = "createCandidate";
const statuses = z.object({ toolStatus: num, nexusStatus: num }).catch({});

/** What a failure of the tool's call means, as the contract says it. */
function refusalOf(e: unknown, action: string): ConnectorError {
  const { toolStatus, nexusStatus } = statuses.parse(e);
  const refused = (words: string, facts: { mark?: string; missing?: string[] }) =>
    Object.assign(new ConnectorError("refused", words), facts);
  switch (toolStatus) {
    case undefined:
      break;
    case 401:
      return refused("BoondManager refused the keys kept in Nexus", { mark: "credential" });
    case 403: {
      const right = rightOf(action);
      return refused("BoondManager did not give this user the right", right ? { missing: [right] } : {});
    }
    case 404:
      return new ConnectorError("not-found");
    case 429:
      return new ConnectorError("rate-limited", "BoondManager asks to wait");
    case 422:
      if (action === CREATES) return new ConnectorError("invalid", "BoondManager did not take the record");
      /* the reads are always the same, so it is no wrong field: the month is over, or the keys in Nexus are wrong */
      return Object.assign(new ConnectorError("rate-limited", "BoondManager refused the call"), {
        retryAfter: MONTH_WAIT,
        mark: "quota-or-keys"
      });
    default:
      return new ConnectorError("unavailable", "BoondManager did not answer");
  }
  if (nexusStatus === 401 || nexusStatus === 403) return refused("Nexus refused the key", { mark: "nexus-key" });
  if (nexusStatus === 429) return new ConnectorError("rate-limited", "Nexus asks to wait");
  if (nexusStatus === 408) return new ConnectorError("unavailable", "Nexus did not answer");
  if (nexusStatus === 404) return refused("Nexus has no such tool for this key", { mark: "tool" });
  if (nexusStatus !== undefined && nexusStatus >= 400 && nexusStatus < 500)
    return refused("Nexus refused the call", { mark: "nexus-ids" });
  return new ConnectorError("unavailable", "Nexus did not answer");
}

/** The root of a typed address, or null when it is none that a key may go to. */
function rootOf(address: string) {
  const url = URL.canParse(address) ? new URL(address) : null;
  return url?.protocol === "https:" ? url.origin : null;
}

export function nexusExecute({
  address,
  toolId,
  credentialId,
  key,
  env,
  run = executeFirmTool
}: {
  address: string | null;
  toolId: string;
  credentialId: string;
  key: string;
  env: { [name: string]: string | undefined };
  run?: typeof executeFirmTool;
}): Run {
  const base = address ? rootOf(address) : env[FIRM_BASE_URL_VAR]?.trim() || env[BASE_URL_VAR]?.trim();
  return async (action, input) => {
    if (!base)
      throw Object.assign(new ConnectorError("refused", "Nexus needs the https address of its API"), {
        mark: "address"
      });
    const used = { ...env, [FIRM_KEY_VAR]: key, [FIRM_KEY_FILE_VAR]: undefined, [FIRM_BASE_URL_VAR]: base };
    try {
      return await run({ toolId, credentialId, action, input }, {}, used);
    } catch (e) {
      throw refusalOf(e, action);
    }
  };
}
