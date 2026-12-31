/* A stand-in of BoondManager's own API for the tests: it answers each address with the recorded, invented reply of its action, so a
   reader can be run on the direct way as on the recorded one. No call leaves this machine. */

import { codeOf } from "../../../../../server/connectors/errors.ts";
import { recordedExecute } from "../connector/recorded.ts";
import type { Fetch } from "../direct.ts";

export type Asked = { action: string; input: { [name: string]: unknown } };
/** Answers a call in place of the recorded reply: a status and a body, or null to let it through. */
export type Instead = (action: string, input: Asked["input"]) => [number, object] | null;

const LISTS: { [path: string]: string } = {
  candidates: "searchCandidates",
  resources: "searchResources",
  companies: "searchCompanies",
  opportunities: "searchOpportunities"
};
const ONE: { [path: string]: string } = {
  candidates: "Candidate",
  resources: "Resource",
  opportunities: "Opportunity"
};
const PART: { [path: string]: string } = {
  information: "Information",
  "technical-data": "TechnicalData",
  actions: "Actions"
};

/** The action an address stands for, with its input. */
function askedOf(url: URL, init: RequestInit): Asked {
  const [, list, id, part] = /^\/api\/([a-z]+)(?:\/([^/]+))?(?:\/([a-z-]+))?$/.exec(url.pathname) ?? [];
  if (init.method === "POST" && list === "candidates")
    return { action: "createCandidate", input: JSON.parse(String(init.body)) };
  if (list === "application")
    return { action: id === "dictionary" ? "getApplicationDictionary" : "getApplicationCurrentUser", input: {} };
  if (id) return { action: `get${ONE[list]}${PART[part]}`, input: { id: decodeURIComponent(id) } };
  const input = Object.fromEntries(
    [...url.searchParams].map(([k, v]) => [k, ["page", "maxResults"].includes(k) ? Number(v) : v])
  );
  return { action: LISTS[list], input };
}

export function recordedFetch({ instead = () => null }: { instead?: Instead } = {}) {
  const asked: Asked[] = [];
  const fetch: Fetch = async (url, init) => {
    const call = askedOf(new URL(url), init);
    asked.push(call);
    const given = instead(call.action, call.input);
    if (given) return new Response(JSON.stringify(given[1]), { status: given[0] });
    try {
      return new Response(JSON.stringify(await recordedExecute(call.action, call.input)), { status: 200 });
    } catch (e) {
      return new Response("{}", { status: codeOf(e) === "not-found" ? 404 : 500 });
    }
  };
  return { fetch, asked };
}
