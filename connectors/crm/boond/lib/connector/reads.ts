/* The five functions of the CRM contract (server/connectors/contracts/crm.ts) on the seed's reads of this folder
   (../v3/*.ts, ../call.ts: the error mapping, log lines without a body).
   Each function takes deps { execute, now, signal, codes } and answers the contract's shape; a failure is a ConnectorError
   with a word of server/connectors/errors.ts. codes: what the numbers of a state mean in this agency (../states.ts).

   Paging: a list is read COPY_ROWS rows a page, oldest first (clients, which have no such order, by name): somebody edited while
   a copy runs keeps their place. `after` is the next page's number as text ("2", "3", ...); `next` is null on the last page.
   Ids: a need is "opportunity:<CRM id>", a person "candidate:<CRM id>" or "resource:<CRM id>", a client
   "company:<CRM id>". Any other id is an id this CRM cannot hold: not-found, with no call.
   Mapping (CRM value -> contract field):
     need     title <- title (else reference) · client <- the company related (id, name) · state <- by codes: "open", "won"
              or "lost", any other "closed" · openedOn <- day of creationDate · owner <- name
              of the main manager · description <- description and criteria (getNeed only; null in a list)
     person   name <- first and last name · headline <- title · location <- town, country · skills <- skills and
              tools · email <- email1 · linkedin <- the LinkedIn address of the social networks, left out when they are not
              told · doNotContact <- a candidate's state, by codes, left out when no state of the agency says it · positions <- the references
              of the technical data, a start or end kept only when it is a whole day · history <- the person's actions,
              newest first: at <- startDate, kind <- the action type's label, text <- text
              A candidate is "candidate:<number>", and also read by the number alone; a consultant is also read as
              "resource-<number>", the form a page can hold in the copy (../write.ts)
     client   name, site <- website · own <- the company's state is Client (1), not Prospect or Former Client
   A person's civility, birth date or age is never read into an answer. */

import type { Execute } from "../call.ts";
import { ConnectorError, codeOf } from "../../../../../server/connectors/errors.ts";
import { callCrm } from "../call.ts";
import { MAX_PAGE, type Kind } from "../constants.ts";
import { wholePage } from "../page.ts";
import type { Codes } from "../states.ts";
import { readNeeds, readNeed, readPerson } from "../v3/index.ts";
import { ACTION_TYPE, CLIENT_COMPANY_STATE } from "../v3/codes.ts";
import { listOf, totalOf, text, checked, type Row } from "../v3/map-common.ts";
import { toPersonLine } from "../v3/map-person.ts";

/** What a pace refusal or a missing setting of one call leaves behind. */
export type Signal = { rateLimited?: boolean; notSetUp?: boolean };
/** What every read takes: the tool, the clock, the signal of the call, and what the states mean (first: the first page of a list). */
export type Deps = {
  execute: Execute;
  now: () => Date;
  signal?: Signal;
  codes: (first?: boolean) => Promise<Codes>;
};
/** The most rows BoondManager gives in a page: its calls are counted by the month. */
export const COPY_ROWS = 500;
export type NeedLine = ReturnType<typeof import("../v3/map-need.ts").toNeedLine>;
export type PersonLine = ReturnType<typeof toPersonLine>;
/** A line of a person's history. */
export type HistoryEntry = { at: string | null; kind: string; text: string };

const NEED_ID = /^opportunity:[A-Za-z0-9_-]{1,40}$/;
const CANDIDATE_ID = /^(?:candidate:([A-Za-z0-9_-]{1,40})|(\d{1,40}))$/;
const RESOURCE_ID = /^resource(?::([A-Za-z0-9_-]{1,40})|-(\d{1,40}))$/;
const ACTIONS_OF: { [kind: string]: string } = { candidate: "getCandidateActions", resource: "getResourceActions" };
const MAX_HISTORY = 50;

/** The page asked by `after`: 1 without it; a whole number 1 to MAX_PAGE as text, else invalid. */
export function pageOf(after: string | null | undefined) {
  if (after === undefined || after === null) return 1;
  if (!/^[1-9]\d{0,3}$/.test(String(after)) || Number(after) > MAX_PAGE)
    throw new ConnectorError("invalid", "after is the next of the page before");
  return Number(after);
}
const nextOf = (page: number, total: number) => (page * COPY_ROWS < total && page < MAX_PAGE ? String(page + 1) : null);

/** Whom an id names, or null for one this CRM cannot hold. */
export function personIdOf(id: string): { kind: Kind; crmId: string } | null {
  const [, candidate, number] = CANDIDATE_ID.exec(id) ?? [];
  if (candidate ?? number) return { kind: "candidate", crmId: candidate ?? number };
  const [, resource, dashed] = RESOURCE_ID.exec(id) ?? [];
  return (resource ?? dashed) ? { kind: "resource", crmId: resource ?? dashed } : null;
}

/** The contract's error of any failure of a read. deps.signal tells a pace refusal and a missing setting apart. */
export function connectorError(e: unknown, signal: Signal = {}) {
  if (e instanceof ConnectorError) return e;
  if (signal.rateLimited) return new ConnectorError("rate-limited");
  if (signal.notSetUp) return new ConnectorError("not-connected");
  const code = codeOf(e);
  if (code === "not-found" || code === "invalid" || code === "refused") return new ConnectorError(code);
  return new ConnectorError("unavailable");
}

const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
/** "YYYY-MM-DDThh:mm" from a CRM time ("2026-11-20T10:30:00+0100" or "2026-10-03 14:00:00"), a day at 00:00, else null. */
export function isoTimeOf(v: unknown) {
  const m = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}))?/.exec(typeof v === "string" ? v : "");
  return m ? `${m[1]}T${m[2] ?? "00:00"}` : null;
}

function stateOf(code: number | undefined, codes: Codes) {
  if (code === undefined) return "closed";
  if (codes.open.includes(code)) return "open";
  return codes.won.includes(code) ? "won" : codes.lost.includes(code) ? "lost" : "closed";
}
function toNeed(line: NeedLine, codes: Codes, description: string | null = null) {
  return {
    id: line.id,
    title: line.title ?? line.reference ?? line.id,
    client: line.client ? { id: line.client.id, name: line.client.name ?? "" } : null,
    state: stateOf(line.state?.code, codes),
    openedOn: day(line.received),
    owner: line.manager?.name ?? null,
    description
  };
}

/** Nobody may write to them: said by a candidate's state only, and only where the agency has a state that says so. */
const noContact = (kind: string, code: number | undefined, codes: Codes) =>
  kind === "candidate" && codes.doNotContact && code !== undefined
    ? { doNotContact: codes.doNotContact.includes(code) }
    : {};

export function toPerson(
  line: Pick<PersonLine, "id" | "name" | "title" | "city" | "country" | "skills">,
  {
    email = null,
    positions = [],
    history = []
  }: {
    email?: string | null;
    positions?: { title: string; company: string | null; from: string | null; to: string | null }[];
    history?: HistoryEntry[];
  } = {}
) {
  const location = [line.city, line.country].filter(Boolean).join(", ");
  return {
    id: line.id,
    name: line.name,
    headline: line.title ?? null,
    email,
    location: location || null,
    skills: line.skills,
    positions,
    history
  };
}

export async function listNeeds(deps: Deps, { state = "open", after }: { state?: string; after?: string } = {}) {
  try {
    const page = pageOf(after);
    const codes = await deps.codes(!after);
    if (state !== "all" && !codes.open.length)
      throw new ConnectorError("invalid", "no opportunity state is marked active: name the open ones in open_states");
    const { longest, needs } = await readNeeds(
      deps,
      { state: state === "all" ? "all" : "open", q: null, page },
      { rows: COPY_ROWS, sort: "creationDate", order: "asc", open: codes.open }
    );
    return { items: needs.map(n => toNeed(n, codes)), next: nextOf(page, longest) };
  } catch (e) {
    throw connectorError(e, deps.signal);
  }
}

export async function getNeed(deps: Deps, { id = "" }: { id?: string } = {}) {
  if (!NEED_ID.test(String(id ?? ""))) throw new ConnectorError("not-found");
  try {
    const need = await readNeed(deps, id);
    return toNeed(need, await deps.codes(), need.text ?? null);
  } catch (e) {
    throw connectorError(e, deps.signal);
  }
}

export async function listPeople(deps: Deps, { query, after }: { query?: string; after?: string } = {}) {
  try {
    const page = pageOf(after);
    const q = text(query);
    const codes = await deps.codes(!after);
    const a = await callCrm(
      deps,
      "searchCandidates",
      {
        sort: "creationDate",
        order: "asc",
        page,
        maxResults: COPY_ROWS,
        ...(q ? { keywords: q, keywordsType: "fullName" } : {})
      },
      COPY_ROWS
    );
    const rows = wholePage(a, { page, rows: COPY_ROWS, what: "people" });
    const items = rows
      .map(raw => {
        const { attributes }: Row = checked(raw, "candidate");
        const line = toPersonLine(raw, "candidate", a.included);
        return {
          ...toPerson(line, { email: text(attributes.email1) }),
          ...(Array.isArray(attributes.socialNetworks) ? { linkedin: line.linkedin } : {}),
          ...noContact("candidate", line.state?.code, codes)
        };
      })
      .filter(p => p.name);
    return { items, next: nextOf(page, totalOf(a.meta, rows)) };
  } catch (e) {
    throw connectorError(e, deps.signal);
  }
}

/** The history of one person, newest first, at most 50 lines. */
export async function historyOf(deps: Deps, kind: string, crmId: string) {
  const a = await callCrm(deps, ACTIONS_OF[kind], { id: crmId });
  return listOf(a.data, "history")
    .map(raw => {
      const r = checked(raw, "action").attributes;
      return {
        at: isoTimeOf(r.startDate) ?? isoTimeOf(r.creationDate),
        kind: ACTION_TYPE[kind][Number(r.typeOf)] ?? "Other",
        text: text(r.text) ?? ""
      };
    })
    .filter((h: HistoryEntry): h is HistoryEntry & { at: string } => !!h.at)
    .sort((x, y) => y.at.localeCompare(x.at))
    .slice(0, MAX_HISTORY);
}

export async function getPerson(deps: Deps, { id = "" }: { id?: string } = {}) {
  const who = personIdOf(id);
  if (!who) throw new ConnectorError("not-found");
  const { kind, crmId } = who;
  try {
    const p = await readPerson(deps, `${kind}:${crmId}`);
    if (!p.name) throw new ConnectorError("not-found");
    const positions = p.positions.map(x => ({
      title: x.title ?? "",
      company: x.company ?? null,
      from: day(x.from),
      to: day(x.to)
    }));
    return {
      ...toPerson(p, { email: p.email ?? null, positions, history: await historyOf(deps, kind, crmId) }),
      ...(kind === "resource" ? { id } : {}),
      ...(p.linkedin ? { linkedin: p.linkedin } : {}),
      ...noContact(kind, p.state?.code, await deps.codes())
    };
  } catch (e) {
    throw connectorError(e, deps.signal);
  }
}

export async function listClients(deps: Deps, { after }: { after?: string } = {}) {
  try {
    const page = pageOf(after);
    const a = await callCrm(
      deps,
      "searchCompanies",
      { sort: "name", order: "asc", page, maxResults: COPY_ROWS },
      COPY_ROWS
    );
    const rows = wholePage(a, { page, rows: COPY_ROWS, what: "clients" });
    const items = rows
      .map(raw => {
        const row = checked(raw, "company");
        const c = row.attributes;
        return {
          id: `company:${row.id}`,
          name: text(c.name),
          site: text(c.website),
          own: Number(c.state) === CLIENT_COMPANY_STATE
        };
      })
      .filter(c => c.name);
    return { items, next: nextOf(page, totalOf(a.meta, rows)) };
  } catch (e) {
    throw connectorError(e, deps.signal);
  }
}
