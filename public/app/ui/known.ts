/* The people the agency already knows for a need, found for another one or held in its CRM (server/app/found/known.ts). The best match of
   them join it before its search is paid for, a few at a time: the AI reads each person who joins. Nothing is asked of an outside service. */
import type {
  App,
  CrmLine,
  KnownAnswer,
  KnownPerson,
  Need,
  NeedAdded,
  Needs,
  Person,
  Search
} from "../../../src/screen-types.ts";
import { O01COPY } from "./copy.ts";
import { LINKS, readLinks } from "./crm-links.ts";
import { addPeople, keepOnce } from "./searches/need-add.ts";
import { pdlPerson } from "./searches/person.ts";
import { AppStore } from "./store.ts";

/** how many join a need by themselves, and how many more a press adds */
export const AT_ONCE = 25;

/** what the server said last of each need, by its id, and whether its CRM was asked; null when it could not be read */
const SAID = new Map<string, (KnownAnswer & { crm: boolean }) | null>(),
  /** the needs asked about since the page opened, the answer still on its way or not */
  ASKED = new Set<string>();

const idsOf = (p: KnownPerson) =>
  p.from === "crm"
    ? /* somebody of a file who is this person of the CRM stands in the need under the file's line */
      [p.id, ...[...LINKS.of].flatMap(([ref, l]) => (l.id === p.id ? [ref] : []))].flatMap(id => [
        `bo:${id}`,
        `id:${id}`
      ])
    : [`id:pdl-${p.person.id}`, `pdl-${p.person.id}`, ...(p.crmId ? [`bo:${p.crmId}`] : [])];
/** Where each person the server named stands: given to the need as somebody known, still waiting, or neither, since a search of the need found
    them itself or a person took them out. */
function sorted(n: Need) {
  const a = SAID.get(n.uid ?? "");
  if (!a) return null;
  const gone = new Set((n.gone ?? []).map(String)),
    /* the need's own mark of each person it holds: true for somebody it was given as known */
    held = new Map(
      (n.added ?? []).flatMap(x =>
        x && typeof x === "object"
          ? [
              ...[x.who, `id:${x.id}`].map(v => [v, !!x.known] as const),
              /* a search found them since: they stand here as the one found */
              ...(x.crm ? [[`bo:${x.crm}`, true] as const] : [])
            ]
          : [[String(x), false] as const]
      )
    ),
    waits = (p: KnownPerson) => !idsOf(p).some(v => gone.has(v) || held.has(v)),
    given = a.people.filter(p => idsOf(p).some(v => held.get(v)) && !idsOf(p).some(v => gone.has(v))),
    waiting = a.people.filter(waits);
  return {
    given,
    waiting,
    crm: a.crm,
    total: a.total - a.people.length + given.length + waiting.length,
    kept: a.ruledOut.filter(x => waits(x.who))
  };
}
/** here: how many of them the need holds; next: how many a press can add; null when nothing was read yet, or it could not be */
export function knownOf(n: Need) {
  const s = sorted(n);
  return s && { here: s.given.length, total: s.total, next: s.waiting.length, ruledOut: s.kept.length, crm: s.crm };
}
export const notRead = (n: Need) => SAID.get(n.uid ?? "") === null;
/** whom the team's rules of contact keep out of the need, each with the reason */
export const keptOut = (n: Need) => sorted(n)?.kept ?? [];

/** Everybody a people search found for the agency who matches the need, in it or not, by the id the search gave them: a search of the need
    pays for none of them again. */
export function foundIds(n: Need) {
  const a = SAID.get(n.uid ?? "");
  return [...(a?.people ?? []), ...(a?.ruledOut ?? []).map(x => x.who)].flatMap(p =>
    p.from === "found" ? [p.person.id] : []
  );
}

/** Asks who is known for a need, by the words of the search that runs, else of its newest. Whether there was something to ask. */
export async function readKnown(X: Needs, n: Need, runs?: Search) {
  const at = X.needs.indexOf(n),
    s = runs ?? X.searches.findLast(x => x?.need === at && x.draft !== true && x.ask);
  if (!X.real || !n.uid || !s?.ask) return false;
  ASKED.add(n.uid);
  const crm = /\bCRM\b/.test(s.src ?? ""),
    r = await fetch("/api/v3/known-people", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      /* a paid search waits for this answer */
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({ criteria: s.ask, needId: n.uid, crm })
    }).catch(() => null),
    a: KnownAnswer | null = r?.ok ? await r.json().catch(() => null) : null;
  SAID.set(n.uid, a && { ...a, crm });
  return true;
}
export const wasAsked = (n: Need) => ASKED.has(n.uid ?? "");

async function join(K: App, X: Needs, n: Need, ps: KnownPerson[]) {
  const ids = ps.flatMap(p => (p.from === "crm" ? [p.id] : [])),
    lines: CrmLine[] = ids.length ? ((await O01COPY.people({ ids, limit: ids.length }, "known")).people ?? []) : [],
    known = new Map<Person, NeedAdded["known"]>(),
    people = await Promise.all(
      ps.map(async p => {
        if (p.from === "crm") {
          const line = lines.find(l => l.id === p.id);
          const q =
            line && X.crm.add({ ...line, positions: p.positions.map(j => ({ ...j, company: j.company ?? "" })) });
          if (q) known.set(q, { by: null, on: null });
          return q ?? null;
        }
        const q = await keepOnce(K, X, pdlPerson(p.person, p.person.id), {}).catch(() => null);
        if (q) known.set(q, { by: p.by, on: p.on });
        return q;
      })
    );
  addPeople(
    K,
    n,
    people.filter(p => p !== null),
    { s: 0, known }
  );
  const wrote = await AppStore.flush();
  if (!wrote.ok) return;
}
/** The best of the known people join the need until it holds `upTo` of them. */
export async function addKnown(K: App, X: Needs, n: Need, upTo = AT_ONCE, runs?: Search) {
  await Promise.all([readKnown(X, n, runs), readLinks(K)]);
  const s = sorted(n),
    next = s?.waiting.slice(0, Math.max(0, upTo - s.given.length)) ?? [];
  if (next.length) await join(K, X, n, next);
}
/** Somebody the rules keep out joins all the same, because a person says so: the rules still ask before a message goes. */
export const addAnyway = (K: App, X: Needs, n: Need, who: KnownPerson) => join(K, X, n, [who]);
