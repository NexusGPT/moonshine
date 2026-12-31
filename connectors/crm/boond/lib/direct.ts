/* The direct way: execute(action, input) on BoondManager's own API, https://ui.boondmanager.com/api, with the names and the input
   the Nexus tool takes, so everything above it is written once (its reference: https://doc.boondmanager.com/api/).

   Each call is signed: the header X-Jwt-Client-Boondmanager holds an HS256 token of the agency's client token and of one user's
   token, signed with the client key. The call then has that user's rights. The token does not end by itself, so it is a key: it is
   never logged, and no error holds it, nor a word of what BoondManager answered.

   Only the actions of ACTIONS are asked. One of them writes: a new candidate. */

import { createHmac } from "node:crypto";
import { z } from "zod";
import { ConnectorError } from "../../../../server/connectors/errors.ts";
import { num, records, text } from "../../../_lib/outside.ts";

export type Run = (action: string, input: { [name: string]: unknown }) => Promise<unknown>;
export type Fetch = (
  url: string | URL,
  init: RequestInit
) => Promise<Pick<Response, "status" | "json"> & Partial<Pick<Response, "headers">>>;

const ADDRESS = "https://ui.boondmanager.com/api";
/** A page of 500 people takes BoondManager longer than one record does. */
const TIMEOUT_MS = 30_000;
/** The wait once the calls of the month are used up, in seconds. A copy asked to wait 20 hours or more is not gone on with. */
export const MONTH_WAIT = 43_200;

/** right: the module of BoondManager a user needs for it. */
type Action = { path: (id: string) => string; right?: string; creates?: true };
const list = (path: string, right: string): Action => ({ path: () => path, right });
const part = (path: string, of: string, right: string): Action => ({ path: id => `${path}/${id}/${of}`, right });
const ACTIONS: { [action: string]: Action } = {
  searchCandidates: list("/candidates", "Candidates"),
  searchResources: list("/resources", "Resources"),
  searchCompanies: list("/companies", "Companies"),
  searchOpportunities: list("/opportunities", "Opportunities"),
  getCandidateInformation: part("/candidates", "information", "Candidates"),
  getCandidateTechnicalData: part("/candidates", "technical-data", "Candidates"),
  getCandidateActions: part("/candidates", "actions", "Candidates"),
  getResourceInformation: part("/resources", "information", "Resources"),
  getResourceTechnicalData: part("/resources", "technical-data", "Resources"),
  getResourceActions: part("/resources", "actions", "Resources"),
  getOpportunityInformation: part("/opportunities", "information", "Opportunities"),
  getApplicationDictionary: { path: () => "/application/dictionary" },
  getApplicationCurrentUser: { path: () => "/application/current-user" },
  createCandidate: { ...list("/candidates", "Candidates"), creates: true }
};
const actionOf = (name: string) => (Object.hasOwn(ACTIONS, name) ? ACTIONS[name] : undefined);
/** The module of BoondManager a user needs for this action, as its screens name it. */
export const rightOf = (name: string) => actionOf(name)?.right;

const base64 = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
function signed({ clientToken, userToken, clientKey }: { clientToken: string; userToken: string; clientKey: string }) {
  const body = `${base64({ alg: "HS256", typ: "JWT" })}.${base64({ userToken, clientToken })}`;
  return `${body}.${createHmac("sha256", clientKey).update(body).digest("base64url")}`;
}

/* BoondManager's codes of a 422 that say more than "a field is wrong". A wrong key is one of them, not a 401. */
const WRONG_KEYS = "1001";
const NO_RECORD = "1003";
const MONTH_OVER = "1216";
const errorBody = z.object({ errors: z.unknown().transform(records) }).catch({ errors: [] });

/** The error of an answer that is not a 2xx. */
function refusalOf(status: number, body: unknown, right: string | undefined, wait: number | undefined) {
  const code = text.parse(errorBody.parse(body).errors[0]?.code);
  const say = (...given: ConstructorParameters<typeof ConnectorError>) => new ConnectorError(...given);
  if (status === 401 || code === WRONG_KEYS)
    return Object.assign(say("refused", "BoondManager refused the keys"), { mark: "keys" });
  /* 501: an application without the right to this address */
  if (status === 403 || status === 501)
    return Object.assign(say("refused", "BoondManager did not give this user the right"), {
      ...(right ? { missing: [right] } : {})
    });
  if (code === MONTH_OVER)
    return Object.assign(say("rate-limited", "BoondManager's monthly limit of calls is reached"), {
      retryAfter: MONTH_WAIT,
      mark: "quota"
    });
  if (status === 429)
    return Object.assign(say("rate-limited", "BoondManager asks to wait"), { ...(wait ? { retryAfter: wait } : {}) });
  if (status === 404 || code === NO_RECORD) return say("not-found");
  if (status === 422) return say("invalid", "BoondManager did not take the request");
  return say("unavailable", `BoondManager answered ${status}`);
}

export function directExecute({
  fetch = globalThis.fetch,
  ...keys
}: {
  clientToken: string;
  userToken: string;
  clientKey: string;
  fetch?: Fetch;
}): Run {
  return async (name, input) => {
    const action = actionOf(name);
    if (!action) throw new ConnectorError("refused", `${name} is not an action of this connector`);
    const { id, ...query } = input;
    const url = new URL(ADDRESS + action.path(encodeURIComponent(String(id ?? ""))));
    if (!action.creates)
      for (const [k, v] of Object.entries(query)) if (v !== undefined && v !== null) url.searchParams.set(k, String(v));
    let answer: Awaited<ReturnType<Fetch>>;
    try {
      answer = await fetch(url, {
        method: action.creates ? "POST" : "GET",
        redirect: "error",
        headers: {
          "X-Jwt-Client-Boondmanager": signed(keys),
          accept: "application/json",
          ...(action.creates ? { "content-type": "application/json" } : {})
        },
        body: action.creates ? JSON.stringify(input) : undefined,
        signal: AbortSignal.timeout(TIMEOUT_MS)
      });
    } catch {
      throw new ConnectorError("unavailable", "BoondManager did not answer");
    }
    const body: unknown = await answer.json().catch(() => undefined);
    if (answer.status < 200 || answer.status >= 300) {
      const seconds = num.parse(Number(answer.headers?.get("retry-after") ?? Number.NaN));
      const wait = seconds && Number.isInteger(seconds) && seconds >= 1 && seconds <= 86_400 ? seconds : undefined;
      throw refusalOf(answer.status, body, action.right, wait);
    }
    if (body === undefined) throw new ConnectorError("unavailable", "BoondManager answered a body that is not JSON");
    return body;
  };
}
