import type {
  App,
  LzChange,
  Needs,
  RunAnswer,
  SearchCrit,
  SearchField,
  SearchRec
} from "../../../../src/screen-types.ts";
import { closed } from "../search-asked.ts";
import { again, R, shown, str } from "./base.ts";
import { everyLang, pdlBody } from "./body.ts";
import { groups } from "./facts.ts";
import { fieldsOf, put } from "./keep.ts";
import { regroup } from "./keywords.ts";
import { model } from "./model.ts";
import { askPDL } from "./run.ts";
import { startRun } from "./timer.ts";

/* ---------------- what to loosen, for a search whose run found nobody ----------------
 The changes come from the search's own criteria: a place widened to its country, a required skill made an assessment criterion,
 the minimum years lowered, a language left out, the last group of keywords left out, a job title, industry or company left out. Each is counted alone by the
 people search's count (POST people-search/count: a number only, nothing spent). The 4 that bring most are shown; the one that
 brings most is ticked, then the one that brings most beside it; the total is the count of the search with the ticked changes.
 A people search that gives no count: the first change alone is ticked, with no number. */
const LZ_SAY: { [id: string]: string } = {
  titles: "Any job title",
  key: "No keyword",
  ind: "Any industry",
  comp: "Any company",
  lang: "Any language"
};
export function lzChanges(X: Needs, S: SearchRec) {
  const out: LzChange[] = [],
    kg = groups(S);
  const G = (id: string): Partial<SearchField> & { l: string; ic: string } =>
    X.groups.find(g => g.id === id) || { l: id, ic: "list-checks" };
  const txt = (a: unknown[]) => a.map(str).filter(Boolean).join(", ");
  S.crit.forEach(c => {
    if (!c?.id || c.id === "rules" || !(c.inc || []).length) return;
    const g = G(c.id),
      base = { id: c.id, ic: g.ic, l: g.l, from: txt(c.inc) };
    if (c.id === "loc") {
      const to = [...new Set(c.inc.map(v => str(String(v).split(",").pop())).filter(Boolean))];
      if (to.join("|").toLowerCase() !== c.inc.map(str).join("|").toLowerCase())
        out.push({ ...base, to: txt(to), inc: to });
    } else if (c.id === "skills")
      out.push({
        ...base,
        from: base.from + ", required",
        to: base.from + ", as an assessment criterion",
        inc: null
      });
    else if (c.id === "years") {
      const lo =
        Array.isArray(c.range) && Number.isFinite(Number(c.range[0]))
          ? Number(c.range[0])
          : Number((String(c.inc[0]).match(/\d+/) || [])[0]);
      if (!(lo > 0)) return;
      const n = Math.max(0, Math.floor((lo * 2) / 3)),
        hi = Array.isArray(c.range) && c.range[1] != null ? +c.range[1] : null;
      out.push({
        ...base,
        to: hi != null && hi < (g.max || 30) ? `${n} to ${hi} years` : `${n} years or more`,
        inc: [hi != null && hi < (g.max || 30) ? `${n} to ${hi} years` : `${n} years or more`],
        range: [n, hi]
      });
    } else if (c.id === "lang" && c.inc.length > 1 && everyLang(S))
      out.push({ ...base, to: txt(c.inc.slice(0, -1)), inc: c.inc.slice(0, -1) });
    else if (c.id === "key" && kg.length > 1)
      out.push({ ...base, to: txt(kg.slice(0, -1).flat()), inc: kg.slice(0, -1).flat() });
    else if (LZ_SAY[c.id]) out.push({ ...base, to: LZ_SAY[c.id], inc: null });
  });
  /* the keywords last: they say what the job is, and with no counts the first change is the one that is ticked */
  return out.sort((a, b) => Number(a.id === "key") - Number(b.id === "key"));
}
export const lzApply = (crit: SearchCrit[], chs: LzChange[]): SearchCrit[] =>
  chs.reduce((cr, ch) => {
    const inc = ch.inc;
    return inc == null
      ? cr.filter(c => c.id !== ch.id)
      : cr.map(c => (c.id === ch.id ? { ...c, inc: [...inc], ...(ch.range ? { range: [...ch.range] } : {}) } : c));
  }, crit);
/* the free count of the search with these changes: a number, or null when the people search gives none */
const lzWith = (S: SearchRec, chs: LzChange[]) => {
  const like = { ...S, crit: lzApply(S.crit, chs) };
  return { ...like, ...regroup(like) };
};
const lzCount = (S: SearchRec, chs: LzChange[]) =>
  fetch("/api/v3/people-search/count", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ criteria: pdlBody(lzWith(S, chs)).criteria })
  })
    .then(r => (r.ok ? r.json() : null))
    .then((j: RunAnswer | null) => (j && Number.isFinite(Number(j.total)) && j.total !== null ? Number(j.total) : null))
    .catch(() => null);
export const lzEmpty = (S: SearchRec, running: boolean) =>
  S &&
  S.k !== "e" &&
  S.mine &&
  !running &&
  !closed(S) &&
  !(S.people || []).length &&
  !!S.pdlMiss &&
  (S.pdlMiss.t === "none" || S.pdlMiss.t === "zero"); /* zero: a run that says what it left out (why.ts zeroOf) */
const lzRedraw = (K: App) => {
  if (shown()) again(K);
};
export function lzStart(K: App, X: Needs, S: SearchRec) {
  const all = lzChanges(X, S);
  const z: NonNullable<SearchRec["lz"]> = { list: [], tick: new Set(), tot: null, busy: true };
  S.lz = z;
  if (!all.length) {
    z.busy = false;
    return z;
  }
  Promise.all(all.map(ch => lzCount(S, [ch]))).then(async ns => {
    if (S.lz !== z) return;
    z.list = all
      .map((ch, k) => ({ ...ch, n: ns[k] }))
      .map((ch, k): [LzChange, number] => [ch, k])
      .sort((a, b) => (b[0].n || 0) - (a[0].n || 0) || a[1] - b[1])
      .slice(0, 4)
      .map(x => x[0]);
    if (z.list.length) z.tick.add(0);
    if (z.list.length > 1 && z.list[0].n != null) {
      const two = await Promise.all(z.list.map((ch, k) => (k ? lzCount(S, [z.list[0], ch]) : Promise.resolve(-1))));
      if (S.lz !== z) return;
      let b = 1;
      two.forEach((n, k) => {
        if (k && (n || 0) > (two[b] || 0)) b = k;
      });
      z.tick.add(b);
      z.tot = two[b];
    } else z.tot = z.list.length ? (z.list[0].n ?? null) : null;
    z.busy = false;
    lzRedraw(K);
  });
  return z;
}
const ASKS = new WeakMap<object, number>();
export function lzTotal(K: App, S: SearchRec) {
  const z = S.lz;
  if (!z) return;
  const chs = z.list.filter((_, k) => z.tick.has(k)),
    /* two quick ticks ask twice: only the answer of the last ask is said */
    turn = (ASKS.get(z) ?? 0) + 1;
  ASKS.set(z, turn);
  z.tot = null;
  z.busy = true;
  lzRedraw(K);
  lzCount(S, chs).then(n => {
    if (S.lz !== z || ASKS.get(z) !== turn) return;
    z.tot = n;
    z.busy = false;
    lzRedraw(K);
  });
}
/** the ticked changes go into the search's criteria, and are kept with it (loosened) */
export function lzKeep(K: App, X: Needs, S: SearchRec, chs: LzChange[]) {
  Object.assign(S, lzWith(S, chs));
  S.fields = fieldsOf(X, S);
  S.loosened = [
    ...(S.loosened || []),
    ...chs.map(ch => ({ id: ch.id, from: ch.from, to: ch.to, n: ch.n, at: new Date().toISOString() }))
  ].slice(-20);
  S.lz = null;
  S.pdlMiss = null;
  put(K, S, ["fields", "kg", "kgl", "kgf", "kgo", "loosened", "pdlMiss"]);
}
/** "Loosen n and run" */
export function lzGo(K: App, X: Needs, i: number) {
  const S = model(K).L[i],
    z = S?.lz;
  if (!z || z.busy || !z.tick.size) return;
  const chs = z.list.filter((_, k) => z.tick.has(k));
  lzKeep(K, X, S, chs);
  R.person = null;
  startRun(K, i);
  askPDL(K, i);
  K.toast(`Running with ${chs.length} change${chs.length > 1 ? "s" : ""}`);
}
