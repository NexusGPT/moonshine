/* The two ways to BoondManager for the tests, each answered with the recorded, invented replies: its own API (recordedFetch), and a
   Nexus tool on 127.0.0.1 (nexusStandIn). No call leaves this machine. */

import http from "node:http";
import { codeOf } from "../../../../../server/connectors/errors.ts";
import { portOf } from "../../../../../server/port-of.ts";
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

/** The Nexus tool route (POST /api/public/v1/tools/<tool id>/execute). It answers in the Nexus envelope; `instead` gives the status and
    the body of the tool's own answer; setStatus makes Nexus itself refuse. */
export async function nexusStandIn({ instead = () => null }: { instead?: Instead } = {}) {
  const seen: {
    method: string | undefined;
    url: string | undefined;
    key: string | string[] | undefined;
    body: { credentialId?: string; action?: string; input?: Asked["input"] };
  }[] = [];
  let status = 200;
  const server = http.createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const parsed = JSON.parse(body || "{}");
    seen.push({ method: req.method, url: req.url, key: req.headers["api-key"], body: parsed });
    res.setHeader("content-type", "application/json");
    const end = (code: number, answer: object) => {
      res.statusCode = code;
      res.end(JSON.stringify(answer));
    };
    if (status !== 200)
      return end(status, { success: false, error: { code: "UNAUTHORIZED", message: "invented refusal" } });
    const refused = (tool: number) =>
      end(502, {
        success: false,
        error: { code: "EXTERNAL_TOOL_EXECUTION_FAILED", message: `Tool endpoint responded with HTTP ${tool}` }
      });
    const given = instead(parsed.action, parsed.input);
    if (given && given[0] >= 300) return refused(given[0]);
    try {
      const result = given ? given[1] : await recordedExecute(parsed.action, parsed.input);
      end(200, { success: true, data: { success: true, result } });
    } catch (e) {
      refused(codeOf(e) === "not-found" ? 404 : 500);
    }
  });
  await new Promise<void>(r => server.listen(0, "127.0.0.1", () => r()));
  return {
    seen,
    server,
    base: `http://127.0.0.1:${portOf(server)}`,
    setStatus: (s: number) => {
      status = s;
    }
  };
}
