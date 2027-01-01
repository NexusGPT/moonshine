/* What the Searches tab of a need says about one search: where each person stands, the runs that brought them and what it looks for.
   Every figure is read from what the app holds; a run whose date or people are not known says so instead of a number. */
import type { App, Need, Person, SearchRec } from "../../../../src/screen-types.ts";
import { O01NEEDPAGE, O01NEEDPPL } from "../screen-need.ts";
import { data, HELD, nameOf, pst, RUNS, svcId } from "./base.ts";
import { WHEN, everyLang, whenOf } from "./body.ts";
import { heldIn, heldOf, inNeed, isSkipped } from "./need-add.ts";
import { rows } from "./overview.ts";
import { timeWords } from "./schedule.ts";
import { sourceSaid } from "./top.tsx";
import { wdOf } from "./widen.ts";

export type Line = { S: SearchRec; i: number };
/** the searches of this need, newest first */
export function linesOf(K: App, of: (n: Need) => unknown[], need: Need): Line[] {
  const X = data(K),
    mine = new Set(of(need)),
    held = () => rows(K).filter(({ S }) => mine.has(X.searches[S.at ?? -1]));
  const out = held();
  /* a draft that became a search in place (a similar search) leaves the count of the list unchanged: the list is read again */
  if (out.length >= mine.size) return out;
  if (HELD.m) HELD.m.n = -1;
  return held();
}

/** 0: to review; -1: skipped; else the step of the person in the need */
export function stepOf(K: App, S: SearchRec, p: Person): number {
  const n = data(K).open;
  if (n && isSkipped(K, S, p)) return -1;
  const held = heldOf(K, p);
  if (n && heldIn(K, n, held)) return O01NEEDPPL.step(n, held);
  return inNeed(K, p) ? pst(K, held) : 0;
}
/** the people of a search: its own list; where it keeps none, the people of the need that the need says it brought */
export function peopleFor(K: App, S: SearchRec): Person[] {
  if (S.people.length) return S.people;
  const item = data(K).searches[S.at ?? -1];
  return item ? O01NEEDPAGE.ranked().filter(p => O01NEEDPAGE.sourceOf(p) === item) : [];
}
export const toReview = (K: App, S: SearchRec) => peopleFor(K, S).filter(p => stepOf(K, S, p) === 0);

export const kindIcon = (K: App, S: SearchRec) => {
  const it = data(K).searches[S.at ?? -1];
  if (it?.way === "similar" || it?.sim) return "users-round";
  if (it?.way === "boolean") return "braces";
  if (S.sentence) return "message-square-text";
  return S.src === "CRM" ? "database" : S.src === "Moonshine" ? "users" : "sliders-horizontal";
};

/* ---- the chips of "Looks for" ---- */
export type Chip = { key: string; icon: string; text: string; more?: number; full?: string };
export function chipsOf(S: SearchRec): Chip[] {
  const out: Chip[] = [{ key: "src", icon: "database", text: sourceSaid(S) }];
  const left: string[] = [];
  for (const g of S.crit) {
    left.push(...g.exc);
    if (!g.inc.length) continue;
    const short = g.inc.length < 3 && g.inc.join("").length < 17,
      when = g.id === "titles" || g.id === "comp" ? whenOf(S, g.id) : "current",
      said = when === "current" ? "" : ` (${WHEN.find(w => w[0] === when)?.[1].toLowerCase()})`,
      join = g.id === "lang" && everyLang(S) ? " and " : " or ";
    out.push({
      key: g.id,
      icon: g.ic || "list-checks",
      text: `${short ? g.inc.join(join) : g.inc[0]}${said}`,
      more: short ? 0 : g.inc.length - 1,
      full: short ? undefined : g.inc.join(", ")
    });
  }
  if (left.length) out.push({ key: "no", icon: "ban", text: `${left.length} left out`, full: left.join(", ") });
  return out;
}

/* ---- the runs ---- */
export type Run = {
  id: string;
  /** when it ran, as an ISO time or the words the store kept; "" while the server has not said */
  at: string;
  /** the new people it brought; null when nothing says */
  n: number | null;
  /** who of the search it brought, by person id; null when nothing names them */
  who: Set<string> | null;
  label?: string;
};
const who = (ids: unknown[]) => new Set(ids.map(x => svcId({ id: String(x) })));

/** the runs of a search, newest first; `said` holds the dates asked of the server for runs that added nobody */
export function runsOf(K: App, S: SearchRec, said: Map<string, string>): Run[] {
  const added = (data(K).open?.added ?? []).flatMap(a => (a && typeof a === "object" ? [a] : [])),
    ids = [...new Set([...(S.runPrev ?? []), S.run?.id ?? ""])].filter(Boolean),
    kept = RUNS(S.runs);
  let out: Run[] = [];
  if (ids.length)
    out = ids.map(id => {
      const mine = added.filter(a => a.run === id),
        at = mine.map(a => String(a.at || "")).sort()[0] ?? (id === S.run?.id ? S.run?.at : undefined) ?? said.get(id);
      const failed = id === S.run?.id && S.run.status === "failed" && !mine.length;
      return {
        ...{ id, at: at ?? "", n: mine.length, who: who(mine.map(a => a.id)) },
        ...(failed ? { label: "Failed" } : {})
      };
    });
  else if (kept.length)
    out = kept.map((r, i) => {
      const latest = i === kept.length - 1,
        ids = latest ? (data(K).searches[S.at ?? -1]?.newIds ?? null) : null;
      return { id: `r${i}`, at: String(r[0]), n: Number(r[1]), who: ids ? who(ids) : null };
    });
  const wide = wdOf(S).runs.map((w, i) => ({
    id: `w${i}`,
    at: w.at,
    n: w.fresh,
    label: w.label,
    who: who(
      Object.entries(wdOf(S).by)
        .filter(([, l]) => l.includes(w.label))
        .map(([p]) => p)
    )
  }));
  const t = (r: Run) => Date.parse(r.at) || 0;
  out = [...out.reverse(), ...wide].sort((a, b) => t(b) - t(a));
  return out;
}

/** "Today" and "07:00" of a stored time */
export function dayHour(at: string): [string, string] {
  const said = shortDay(timeWords(at)),
    m = /^(.*?)\s+(\d{1,2}:\d{2})$/.exec(said);
  return m ? [m[1], m[2]] : [said, ""];
}
export const searchName = nameOf;
/** a month in three letters, for a day in a narrow place */
export const shortDay = (said: string) =>
  said.replace(/\b(January|February|March|April|June|July|August|September|October|November|December)\b/g, m =>
    m.slice(0, 3)
  );
