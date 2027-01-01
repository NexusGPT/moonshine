/* The connector's own writes switch, around one execute(action, input) of the CRM tool.
   - A read (an action that starts with "search" or "get") always passes.
   - Any other action changes the CRM: it passes only when the switch is on (CRM_WRITES "1"; off by default). Off, it
     is refused before any call.
   - An action that sends to a person (a send, an invitation, an InMail) is refused always, switch on or off: every
     send is a dry run (the same rule as lib/nexus/tool-tool.ts).
   The refusal carries code "refused" and names the action only, never an input.
   onlyCreates is the guard of a connection made in the window, which has no switch: the window says that a person can be added, and
   that nothing there is changed, so a new candidate is the one change that passes. */

import { ConnectorError } from "../../../../../server/connectors/errors.ts";
import { NexusAdapterError } from "../../../../_lib/nexus-client/errors.ts";
import { SEND_ACTION_RE } from "../../../../_lib/nexus-client/execute-tool.ts";
import type { Run } from "../direct.ts";

export const WRITES_VAR = "CRM_WRITES";
export const READ_ACTION_RE = /^(search|get)[A-Z]/;
/** A change that sends: SEND_ACTION_RE reads words between separators; this one also reads camelCase ("sendEmail"). */
const SENDS_RE = /send|invit|inmail/i;
const sends = (action: string) =>
  SEND_ACTION_RE.test(action) || (!READ_ACTION_RE.test(action) && SENDS_RE.test(action));

/** true when the environment turns the writes on: CRM_WRITES is exactly "1". */
export const writesOn = (env: { [name: string]: string | undefined } = {}) =>
  String(env[WRITES_VAR] ?? "").trim() === "1";

/** execute wrapped by the switch. */
export function guardExecute(
  execute: (action: string, input: { [name: string]: unknown }) => Promise<unknown>,
  { writes = false }: { writes?: boolean } = {}
) {
  return async (action: string, input = {}) => {
    if (sends(String(action)))
      throw new NexusAdapterError("refused", `Not sent: dry run. The action "${action}" sends to a person`);
    if (!READ_ACTION_RE.test(String(action)) && writes !== true) {
      throw new NexusAdapterError(
        "refused",
        `The action "${action}" changes the CRM and the connector's writes are off (${WRITES_VAR})`
      );
    }
    return execute(action, input);
  };
}

/** execute that reads, and makes a new candidate; any other change is refused before a call. */
export const onlyCreates =
  (execute: Run): Run =>
  async (action, input) => {
    if (!READ_ACTION_RE.test(action) && action !== "createCandidate")
      throw new ConnectorError(
        "refused",
        `The action "${action}" would change a record, which this connector never does`
      );
    return execute(action, input);
  };
