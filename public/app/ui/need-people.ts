/* Who is in a need, by the identities it stores: "bo:" + the CRM's id of a person, else "id:" + their own id. A place in the list of people counts in the sample only, where that list never changes. */

import type { Member, Need, NeedAdded, Person, Search } from "../../../src/screen-types.ts";
import { dayWords, storedRun } from "./need-dates.ts";
import type { Col } from "./table/model.ts";
import { APPSERVICE } from "./words.ts";

/** The recruiters of a need that can be shown: a stored entry may be a bare name, or hold no name at all (then there is no face). */
export function namedOwners(own: unknown[] | undefined): Member[] {
  return (own ?? []).flatMap(o => {
    if (typeof o === "string")
      return o.trim()
        ? [
            {
              n: o.trim(),
              i: o
                .split(/\s+/)
                .map(w => w.charAt(0))
                .join("")
                .slice(0, 2)
                .toUpperCase()
            }
          ]
        : [];
    return isMember(o) ? [o] : [];
  });
}
const isMember = (o: unknown): o is Member => typeof o === "object" && o !== null && "n" in o && !!o.n;

type Known = Pick<Person, "id" | "bo">;
type Stored = string | number;
const has = (v: unknown) => v != null && v !== "";

export const whoOf = (p: Known) => (!p ? null : has(p.bo?.id) ? `bo:${p.bo?.id}` : has(p.id) ? `id:${p.id}` : null);
export const isWho = (v: Stored) => typeof v === "string" && /^(bo|id):./.test(v);
export const isPlace = (v: Stored) =>
  (typeof v === "number" && Number.isInteger(v) && v >= 0) || (typeof v === "string" && /^\d+$/.test(v));

/** What a need may have stored for a person: one linked to the CRM after they were added still stands there under their own id. */
const storedAs = (p: Known): Stored[] => [whoOf(p), has(p.id) ? `id:${p.id}` : null].filter(v => v !== null);
const nameIn = (a: NonNullable<Need["added"]>[number]) => (a && typeof a === "object" ? a.who || a.id : a);

/** the added entry of a person on a need (any stored shape), or null */
export function addedOf(n: Pick<Need, "added">, p: Known) {
  if (!p || !Array.isArray(n?.added)) return null;
  const as = new Set([...storedAs(p), String(p.id ?? "")]);
  return n.added.find(a => has(nameIn(a)) && as.has(String(nameIn(a)))) ?? null;
}

type Fit = NonNullable<NeedAdded["fit"]>;
const MARKS = new WeakMap<object, { n: number; at: Map<string, Partial<NeedAdded>> }>();
/** what a need keeps of a person it was given: a table asks it of every line, so a need's list is read once */
function markIn(n: Pick<Need, "added"> | null | undefined, p: Known): Partial<NeedAdded> | undefined {
  const added = n?.added;
  if (!Array.isArray(added)) return;
  let kept = MARKS.get(added);
  if (kept?.n !== added.length) {
    kept = { n: added.length, at: new Map() };
    for (const a of added) if (a && typeof a === "object") kept.at.set(String(nameIn(a)), a);
    MARKS.set(added, kept);
  }
  for (const as of [...storedAs(p), p.id]) {
    const mark = kept.at.get(String(as));
    if (mark) return mark;
  }
}
/** what the people search said of a person when it found them for this need */
export const fitIn = (n: Pick<Need, "added"> | null | undefined, p: Known): Fit | undefined => markIn(n, p)?.fit;
/** What it said of a line of a search: the line is that search's own. A person kept in Moonshine is held across needs and carries what the
    last search said, whichever need it was for, so of them only what a need keeps counts (fitIn). */
export const lineFit = (p: Pick<Person, "pdl" | "xf" | "fit">) => (p.pdl && !p.xf ? p.fit : undefined);
/** the score of what the people search said, a whole number; null when it gave none */
export const scoreOfFit = (fit: Partial<Fit> | undefined) =>
  typeof fit?.score === "number" ? Math.round(fit.score) : null;
/** the score it gave them for this need alone: another need's says nothing here */
export const foundScore = (n: Pick<Need, "added"> | null | undefined, p: Known) => scoreOfFit(fitIn(n, p));
/** when a person joined this need, "" when no day was stored */
export const addedAt = (n: Pick<Need, "added"> | null | undefined, p: Known) => markIn(n, p)?.at ?? "";
/** The search that found a person for this need: two may share a name, so the one at the place kept with them, while it still has that name
    or that run (a draft taken out of the list moves the ones after it). */
export function searchIn(n: Pick<Need, "added"> | null | undefined, p: Known, searches: Search[]) {
  const m = markIn(n, p),
    s = searches[m?.sx ?? -1];
  return m && s && (s.name === m.search || (m.run && [s.run?.id, ...(s.run?.prev ?? [])].includes(m.run)))
    ? s
    : undefined;
}
/** Where a person of a need comes from: the agency knew them before its search, and who found them last says so, else the search. */
export function sourceIn(n: Pick<Need, "added"> | null | undefined, p: Known, searches: Search[]) {
  const known = markIn(n, p)?.known;
  if (!known) return searchIn(n, p, searches);
  const day = known.on ? `, ${dayWords(new Date(known.on))}` : "";
  return { name: `Found ${known.by ? `by ${known.by}` : "earlier"}${day}`, ic: "history" };
}
/** Whether a search found this person for the need. Many searches have the same name, of one need or of several, so the name counts only for
    a mark that keeps no place, as the first ones did, and for a search that ran. */
export function foundBy(n: Pick<Need, "added"> | null | undefined, p: Known, s: Partial<Search>, searches: Search[]) {
  const m = markIn(n, p);
  return !!m && (m.sx == null ? !!storedRun(s) && m.search === s.name : searchIn(n, p, searches) === s);
}
/** the higher score of the people search first, and who has none last */
export const byFit = (n: Pick<Need, "added">, a: Known, b: Known) =>
  (fitIn(n, b)?.score ?? -1) - (fitIn(n, a)?.score ?? -1);
/** its score as a column beside ours, once it gave somebody one; where it is the only score it needs none */
export function fitCol<P extends Known>(people: P[], fitOf: (p: P) => Fit | undefined): Col<P>[] {
  return !APPSERVICE.searchScores && people.some(p => fitOf(p)?.score != null)
    ? [{ id: "fit", g: "Match", l: `${APPSERVICE.searchHead} score`, w: 100, t: "num", v: p => fitOf(p)?.score ?? "" }]
    : [];
}

let PLACES: { all: Known[]; n: number; at: Map<Stored, number[]> } | null = null;
/** The places in `all` of each identity a need may have stored: read once for every need of a drawing, and again in the next task. */
export function placesIn(all: Known[]) {
  if (PLACES?.all === all && PLACES.n === all.length) return PLACES.at;
  const at = new Map<Stored, number[]>();
  all.forEach((p, i) => {
    if (p) for (const v of new Set(storedAs(p))) at.set(v, [...(at.get(v) ?? []), i]);
  });
  PLACES = { all, n: all.length, at };
  queueMicrotask(() => {
    PLACES = null;
  });
  return at;
}
/** The places in `all` of the people of a need, the ones taken out of it left out, and those removed from the app (`removed`: by their own id).
    In the sample, its first need with no list holds everyone. */
export function memberPlaces(
  all: Known[],
  n: Pick<Need, "people" | "added" | "gone" | "i">,
  real: boolean,
  removed: object = {}
): number[] {
  const list = Array.isArray(n.people) ? n.people : !real && n.i === 0 ? null : [],
    gone = Array.isArray(n.gone) ? n.gone : [],
    placed = (l: Stored[]) => (real ? [] : l.filter(isPlace).map(Number)),
    goneAt = new Set(placed(gone)),
    who = new Set<Stored>((list ?? []).filter(isWho)),
    goneWho = new Set(gone.filter(isWho));
  for (const a of Array.isArray(n.added) ? n.added : []) {
    const v = nameIn(a);
    if (v != null && v !== "") who.add(isWho(v) ? v : `id:${v}`);
  }
  const at = list ? new Set([...placed(list), ...[...who].flatMap(v => placesIn(all).get(v) ?? [])]) : all.keys();
  return [...at]
    .sort((a, b) => a - b)
    .filter(i => {
      const p = all[i];
      return !!p && !Object.hasOwn(removed, String(p.id)) && !goneAt.has(i) && !storedAs(p).some(v => goneWho.has(v));
    });
}
/** who a verdict in the panel moves on to: the next one of the list as it stood when the panel opened who has no verdict yet. Never an
    earlier one; nobody when the list is done */
export function nextToJudge(walk: number[], me: number, judged: (i: number) => boolean): number | undefined {
  const at = walk.indexOf(me);
  return at < 0 ? undefined : walk.slice(at + 1).find(i => !judged(i));
}
