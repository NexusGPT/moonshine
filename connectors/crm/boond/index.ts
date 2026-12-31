/* The BoondManager CRM connector (kind crm, docs/connectors/crm.md): candidates are the people, companies the clients, opportunities the
   needs. It reads them, and saves one thing: a new candidate (lib/write.ts). README.md says what is read, and what it costs.

   Everything it asks goes through one function, execute(action, input), which has two ways to BoondManager; an agency picks one in the
   Connect window, and the key that is kept says which (lib/link.ts):
     directly        its own API, with the agency's keys (lib/direct.ts)
     through Nexus   a Nexus tool that covers that API (lib/nexus/window-execute.ts)
   What a state means is read from the agency's own list (lib/states.ts); connector_settings.crm.boond may name it instead.

   An older installation holds the ids of its Nexus tool on the server, and keeps what it had: the state codes it was written for, the
   saved views of the People page (lib/connector/views.ts), and a switch for the writes. From the environment (names only; a value is
   never logged or answered):
     CRM_TOOL_ID, CRM_CREDENTIAL_ID   the Nexus tool and the credential that reach the CRM (lib/nexus/crm-wiring.ts)
     CRM_RELAY_API_KEY (or the file CRM_RELAY_KEY_FILE), CRM_RELAY_BASE_URL   the Nexus key and address, read at call
                                      time (lib/nexus/tool-client.ts); a key typed on Connections wins
     CRM_WRITES                       "1" turns the connector's writes on; off by default (lib/connector/guard.ts)
   Without any of it the connector, loaded alone, answers its hand-written recorded replies (lib/connector/recorded/, invented data) and
   connect.test answers failed, naming the missing variables ("recorded"). connect.needsKey says that it waits: a running server refuses
   it then, so no invented person is shown as the agency's own.
   create({ env, key?, own?, now?, fetch? }) answers the connector (now: the clock, fetch: the direct way's; a test gives its own). */

import contract from "../../../server/connectors/contracts/crm.ts";
import type { ConnectTestOutput } from "../../../server/connectors/contracts/_shapes.ts";
import { codeOf, ConnectorError } from "../../../server/connectors/errors.ts";
import { FIRM_KEY_VAR, firmKey } from "../../_lib/nexus-client/config.ts";
import { isRecord } from "../../_lib/outside.ts";
import { callCrm } from "./lib/call.ts";
import { testLink } from "./lib/connection-test.ts";
import { DETAIL_CALLS, LIST_CALLS } from "./lib/connector/copy-calls.ts";
import { guardExecute, onlyCreates, writesOn } from "./lib/connector/guard.ts";
import {
  connectorError,
  COPY_ROWS,
  type Deps,
  getNeed,
  getPerson,
  listClients,
  listNeeds,
  listPeople,
  type Signal
} from "./lib/connector/reads.ts";
import { recordedExecute } from "./lib/connector/recorded.ts";
import { viewPeople, views } from "./lib/connector/views.ts";
import { directExecute, type Fetch, type Run } from "./lib/direct.ts";
import { type Link, linkOf } from "./lib/link.ts";
import { crmExecuteFromEnv } from "./lib/nexus/crm-wiring.ts";
import { nexusExecute } from "./lib/nexus/window-execute.ts";
import { agencyCodes, type Codes, type Own, SERVER_CODES } from "./lib/states.ts";
import { detailCache } from "./lib/v3/cache.ts";
import { boondWriter, WRITE_FIELDS } from "./lib/write.ts";

export const LABEL = "BoondManager";
/* a mark of our own, two people behind a card: BoondManager's logo waits for its leave */
const LOGO = {
  box: "0 0 24 24",
  paths: [
    ["currentColor", "M8 3a3.2 3.2 0 1 1 0 6.4A3.2 3.2 0 0 1 8 3Z"],
    ["currentColor", "M16 3a3.2 3.2 0 1 1 0 6.4A3.2 3.2 0 0 1 16 3Z"],
    ["currentColor", "M4 11h16a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2Z"]
  ]
};
const NOT_SET_UP_RE = /not set up/i;
type Env = { [name: string]: string | undefined };

/** execute that notes, for the call it serves, a pace refusal and a missing setting (so the error word is right). */
function noting(execute: Run, signal: Signal): Run {
  return async (action, input) => {
    try {
      return await execute(action, input);
    } catch (e) {
      if (isRecord(e) && (e.rateLimited || e.toolStatus === 429)) signal.rateLimited = true;
      if (codeOf(e) === "unavailable" && NOT_SET_UP_RE.test(isRecord(e) ? String(e.message ?? "") : ""))
        signal.notSetUp = true;
      throw e;
    }
  };
}

export default function create({
  env = process.env,
  key: kept = null,
  own = {},
  now = () => new Date(),
  fetch
}: {
  env?: Env;
  key?: string | null;
  own?: Own;
  now?: () => Date;
  fetch?: Fetch;
} = {}) {
  /* the two are kept for the whole process by the number of the record, and another key may open another account */
  detailCache.person.clear();
  detailCache.need.clear();
  const writes = writesOn(env);
  const envWith = (key: string | null) => (key ? { ...env, [FIRM_KEY_VAR]: key } : env);
  const toolFor = (key: string | null) => crmExecuteFromEnv(envWith(key));

  /** How a link reaches BoondManager, and what its states mean. */
  function wayOf(link: Link): { execute: Run; codes: (first?: boolean) => Promise<Codes> } {
    switch (link.kind) {
      case "direct": {
        const { clientToken, userToken, clientKey } = link;
        const execute = onlyCreates(directExecute({ clientToken, userToken, clientKey, fetch }));
        return { execute, codes: agencyCodes({ execute, own, now }) };
      }
      case "nexus": {
        const { address, toolId, credentialId, key } = link;
        const execute = onlyCreates(nexusExecute({ address, toolId, credentialId, key, env }));
        return { execute, codes: agencyCodes({ execute, own, now }) };
      }
      case "server": {
        const { missing, execute } = toolFor(link.key);
        const run = guardExecute(missing.length ? recordedExecute : execute, { writes });
        return { execute: run, codes: async () => SERVER_CODES };
      }
      case "broken": {
        const refuse = async () => {
          throw new ConnectorError("refused", "the key is not complete: type its values again");
        };
        return { execute: refuse, codes: refuse };
      }
    }
  }

  const link = linkOf(kept);
  const way = wayOf(link);
  const { missing } = toolFor(null);
  /** deps of one function call: its own signal. */
  const deps = ({ execute, codes } = way): Deps & { signal: Signal } => {
    const signal: Signal = {};
    return { execute: noting(execute, signal), now, signal, codes };
  };

  /** Whether a Nexus key can be read now, where a call of the server's own tool reads it: typed, in the environment or in its file. */
  const hasKey = () => {
    try {
      return firmKey(envWith(link.kind === "server" ? link.key : null)) !== "";
    } catch {
      return false;
    }
  };

  /** The test of the tool whose ids are on the server. */
  async function testServer(typed: string | null): Promise<ConnectTestOutput> {
    if (missing.length)
      return {
        state: "failed",
        code: "not-connected",
        mark: "server-ids",
        reason: `the CRM tool is not set up on the server: ${missing.join(" and ")} ${missing.length > 1 ? "are" : "is"} not set; until then the connector answers its recorded invented replies`
      };
    const d = deps(typed ? { ...way, execute: guardExecute(toolFor(typed).execute, { writes: false }) } : way);
    try {
      await callCrm(d, "searchCompanies", { sort: "name", order: "asc", page: 1, maxResults: 1 });
      return { state: "connected" };
    } catch {
      if (d.signal.rateLimited)
        return {
          state: "failed",
          code: "rate-limited",
          reason: "the CRM tool asks to wait before the next call: test again in a minute"
        };
      if (d.signal.notSetUp)
        return {
          state: "failed",
          code: "not-connected",
          mark: "server-key",
          reason: "the Nexus key of the CRM tool is not set: type it here or set it on the server"
        };
      return {
        state: "failed",
        code: "unavailable",
        reason: "the CRM tool did not answer the test: check the key and the tool on the server"
      };
    }
  }

  async function test({ key }: { key?: string } = {}): Promise<ConnectTestOutput> {
    /* the core gives the kept key too, for the test after each copy: its way knows the agency's states already */
    const given = key?.trim() || null,
      typed = given === kept?.trim() ? null : given;
    const tried = typed ? linkOf(typed) : link;
    if (tried.kind === "server") return testServer(typed);
    const { execute, codes } = typed ? wayOf(tried) : way;
    return testLink({ ask: (action, input) => callCrm({ execute }, action, input), codes });
  }

  /** One action for a save, with the contract's error word. */
  async function ask(action: string, input: { [name: string]: unknown }) {
    const d = deps();
    try {
      return await callCrm(d, action, input, COPY_ROWS);
    } catch (e) {
      throw connectorError(e, d.signal);
    }
  }
  const write = boondWriter({ ask });
  const saves = {
    writeFields: WRITE_FIELDS,
    writeCandidate: async (given: unknown) => {
      const who = contract.functions.writeCandidate.input.safeParse(given);
      if (!who.success) throw new ConnectorError("invalid", "writeCandidate() was not given a person");
      return write(who.data);
    }
  };
  const viewed = {
    views: async () => views(),
    viewPeople: (input: Parameters<typeof viewPeople>[1]) => viewPeople(deps(), input)
  };

  return {
    label: LABEL,
    logo: LOGO,
    mode: link.kind === "server" && missing.length ? "recorded" : "live",
    writes,
    execute: way.execute,
    copy: { lists: LIST_CALLS, details: DETAIL_CALLS },
    connect: {
      needsKey: async () => link.kind === "server" && (missing.length > 0 || !hasKey()),
      test,
      /** Which boxes the window draws: the kind of the key it is asked with, else of the kept one. With neither, "server" where the ids of
          a Nexus tool are the server's, whose key alone is missing, else "none". */
      way: async ({ key }: { key?: string } = {}) => {
        const { kind } = key ? linkOf(key) : link;
        return { state: !key && kind === "server" && missing.length ? "none" : kind };
      }
    },
    listNeeds: (input: Parameters<typeof listNeeds>[1]) => listNeeds(deps(), input),
    getNeed: (input: Parameters<typeof getNeed>[1]) => getNeed(deps(), input),
    listPeople: (input: Parameters<typeof listPeople>[1]) => listPeople(deps(), input),
    getPerson: (input: Parameters<typeof getPerson>[1]) => getPerson(deps(), input),
    listClients: (input: Parameters<typeof listClients>[1]) => listClients(deps(), input),
    ...(link.kind === "server" ? viewed : {}),
    ...(link.kind === "direct" || link.kind === "nexus" || (link.kind === "server" && writes) ? saves : {})
  };
}
