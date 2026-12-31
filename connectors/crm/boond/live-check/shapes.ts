#!/usr/bin/env node
/* The live check of the BoondManager connector, for what its reference leaves open. It runs ONLY with a direct key in the environment:
     node connectors/crm/boond/live-check/shapes.ts          (MOONSHINE_KEY_CRM_BOOND holds "direct|<client token>|<user token>|<client key>")
   Without one it calls nothing and says so. An agency's calls are counted by the month, so it makes five at most, stops at the first
   that is refused, and asks for one record of a list. It only reads: anything else is stopped here.

   What it prints can be pasted: names of fields, counts, yes and no. Never a value, a name, an address, a key or a sentence of
   BoondManager. The e-mail of the one candidate it reads is searched for, and kept in memory only. */

import { pathToFileURL } from "node:url";
import { z } from "zod";
import type { Env } from "../../../../server/connectors/contracts/_shapes.ts";
import { ConnectorError } from "../../../../server/connectors/errors.ts";
import { isRecord, records } from "../../../_lib/outside.ts";
import { directExecute, type Fetch } from "../lib/direct.ts";
import { linkOf } from "../lib/link.ts";
import { codesFrom } from "../lib/states.ts";

const KEY = "MOONSHINE_KEY_CRM_BOOND";
const MOST_CALLS = 5;
const COPY_ROWS = 500;
const NAME_RE = /^[A-Za-z][A-Za-z0-9]{0,59}$/;

const page = z.object({
  meta: z.object({ totals: z.object({ rows: z.coerce.number() }) }),
  data: z.array(z.object({ attributes: z.record(z.string(), z.unknown()) }))
});
const dictionary = z.object({
  data: z.object({ setting: z.object({ state: z.looseObject({ opportunity: z.array(z.unknown()) }) }) })
});
/** A call that failed: its line is said already. */
class Told extends Error {}
const yes = (is: boolean) => (is ? "yes" : "no");

/** fetch that lets five reads through, and nothing else. */
export function readsOnly(fetch: Fetch): Fetch {
  let made = 0;
  return async (url, init) => {
    if ((init.method ?? "GET") !== "GET") throw new Error("this check only reads");
    if (made === MOST_CALLS) throw new Error("this check makes five calls at most");
    made += 1;
    return fetch(url, init);
  };
}

export async function checkShapes({
  env = process.env,
  fetch = globalThis.fetch,
  say = () => {}
}: {
  env?: Env;
  fetch?: Fetch;
  say?: (line: string) => void;
} = {}): Promise<{ ran: boolean }> {
  const link = linkOf(env[KEY]);
  if (link.kind !== "direct") {
    say(`not run: this check needs a direct key in ${KEY}; nothing was called`);
    return { ran: false };
  }
  const { clientToken, userToken, clientKey } = link;
  const run = directExecute({ clientToken, userToken, clientKey, fetch: readsOnly(fetch) });
  let calls = 0;
  /** One read, told by its error word when it fails. */
  const ask = async (what: string, action: string, input: { [name: string]: unknown } = {}) => {
    calls += 1;
    try {
      return await run(action, input);
    } catch (e) {
      const facts = e instanceof ConnectorError ? [e.code, e.mark, ...(e.missing ?? [])] : ["failed"];
      say(`${what}: ${facts.filter(Boolean).join(", ")}`);
      throw new Told();
    }
  };
  try {
    const user = await ask("the user", "getApplicationCurrentUser");
    const agency = records(isRecord(user) ? user.included : []).find(r => r.type === "agency");
    const named = isRecord(agency?.attributes) && typeof agency.attributes.name === "string";
    say(`the user: read; its agency has a name: ${yes(named)}`);

    const states = await ask("the dictionary", "getApplicationDictionary");
    const read = dictionary.safeParse(states);
    if (!read.success) say("the dictionary: the states are not at data.setting.state");
    else {
      const codes = codesFrom(read.data.data, {});
      say(`opportunity states: ${read.data.data.setting.state.opportunity.length}, active: ${codes.open.length}`);
      say(`a candidate state says "do not contact": ${yes(codes.doNotContact !== null)}`);
    }

    /** One record of a list: the names of its fields. */
    const first = async (what: string, action: string) => {
      const answer = page.safeParse(await ask(what, action, { page: 1, maxResults: 1 }));
      if (!answer.success) {
        say(`${what}: the page is not { meta.totals.rows, data }`);
        return null;
      }
      const { data, meta } = answer.data;
      say(`${what}: one row was asked and given: ${yes(data.length === 1)}`);
      const fields = data[0]?.attributes ?? {};
      say(
        `${what}: fields: ${
          Object.keys(fields)
            .filter(f => NAME_RE.test(f))
            .join(", ") || "none"
        }`
      );
      return { fields, pages: Math.ceil(meta.totals.rows / COPY_ROWS) };
    };
    const candidate = await first("candidates", "searchCandidates");
    if (candidate) {
      const holds = ["title", "email1", "socialNetworks"].map(f => `${f}: ${yes(Object.hasOwn(candidate.fields, f))}`);
      say(`a candidate holds ${holds.join(", ")}`);
      say(`pages of ${COPY_ROWS} a copy of the candidates asks: ${candidate.pages}`);
    }
    const need = await first("opportunities", "searchOpportunities");
    if (need) say(`an opportunity holds title: ${yes(Object.hasOwn(need.fields, "title"))}`);

    const mail = candidate?.fields.email1;
    if (typeof mail !== "string" || !mail.includes("@")) say("a search by e-mail: not asked, the candidate has none");
    else {
      const input = { keywords: mail, keywordsType: "emails", page: 1, maxResults: 5 };
      const found = page.safeParse(await ask("a search by e-mail", "searchCandidates", input));
      const same = found.data?.data.some(r => String(r.attributes.email1).toLowerCase() === mail.toLowerCase());
      say(
        `a search by e-mail finds the exact address: ${yes(same === true)}; rows: ${found.data?.data.length ?? "none"}`
      );
    }
  } catch (e) {
    if (!(e instanceof Told)) say("the check stopped: an answer does not have the shape the connector reads");
  }
  say(`calls made: ${calls}`);
  return { ran: true };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href)
  await checkShapes({ say: (line: string) => console.log(line) });
