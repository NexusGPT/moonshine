/* The people search of the demo: ranks the pool by what is asked. Each field says how near a person is, from 0 to 1; a person is found
   when they are near on the whole. Somebody far on a field that leaves people out (a language, years, a word not wanted) is not. */
import { FAMILIES } from "./families.ts";
import { type One, pool } from "./pool.ts";
import { flat, has, JOBS, SKILLS } from "./words.ts";

type Field = {
  inc?: string[];
  exc?: string[];
  range?: (number | null)[] | { min?: number | null; max?: number | null } | null;
  when?: string;
  groups?: string[][];
};
/** what the page sends to count and to run (searches/body.ts pdlBody) */
export type Asked = {
  titles?: string[];
  skills?: string[];
  locations?: string[];
  companies?: string[];
  languages?: string[];
  industries?: string[];
  keywords?: string[];
  yearsMin?: number | null;
  fields?: { [id: string]: Field };
};

const textOf = new WeakMap<One, string>();
function text(o: One) {
  const had = textOf.get(o);
  if (had) return had;
  const p = o.person,
    t = flat(
      [
        p.title,
        p.summary,
        p.industry,
        o.family.sector.join(" "),
        ...(p.skills ?? []),
        ...(p.experience ?? []).flatMap(e => [e.title, e.company, e.summary]),
        ...(p.education ?? []).map(e => `${e.degree} ${e.field} ${e.school}`)
      ].join(" . ")
    );
  textOf.set(o, t);
  return t;
}
/** how near a person is to a job title or a word: 1 it is theirs, less when it is the same career or the same family of jobs */
function near(o: One, word: string) {
  const w = flat(word.replace(/["*]/g, "").trim());
  if (!w) return 0;
  const job = JOBS.find(j => j.words.includes(w)) ?? JOBS.find(j => has(w, j.words[0])),
    mine = o.role.titles.join("|");
  if (job) {
    if (flat(o.person.title ?? "") === w) return 1;
    if (job.role === mine) return 0.92;
    const other = FAMILIES.find(f => f.roles.some(r => r.titles.join("|") === job.role));
    return other === o.family ? 0.35 : has(text(o), w) ? 0.4 : 0;
  }
  const skill = SKILLS.find(s => s.words.includes(w));
  if (skill) return skill.words.some(x => has(text(o), x)) ? 1 : 0;
  if (has(text(o), w)) return 1;
  /* a longer phrase: the share of its words the profile holds */
  const parts = w.split(/[^a-z0-9+#]+/).filter(x => x.length > 2);
  return parts.length > 1 ? (parts.filter(x => has(text(o), x)).length / parts.length) * 0.8 : 0;
}
const best = (o: One, words: string[]) => Math.max(0, ...words.map(w => near(o, w)));
function placeNear(o: One, place: string) {
  const t = flat(place);
  if (t.includes(flat(o.town))) return 1;
  return t.includes(flat(o.country)) ? (t === flat(o.country) ? 1 : 0.8) : 0.25;
}
const rangeOf = (r: Field["range"]): [number | null, number | null] =>
  Array.isArray(r) ? [r[0] ?? null, r[1] ?? null] : [r?.min ?? null, r?.max ?? null];

/** how near one person is to all that is asked, and whether something leaves them out */
function fit(o: One, a: Asked) {
  const f = a.fields ?? {},
    p = o.person,
    parts: [near: number, weight: number][] = [];
  let out = false,
    job: number | null = null;
  const words = (list: string[] | undefined, weight: number) => {
    if (!list?.length) return;
    const near = best(o, list);
    parts.push([near, weight]);
    if (weight > 4) job = Math.max(job ?? 0, near);
  };
  words(f.titles?.inc ?? a.titles, 6);
  for (const g of f.key?.groups ?? (f.key?.inc?.length ? [f.key.inc] : a.keywords?.length ? [a.keywords] : []))
    words(g, 6);
  const skills = f.skills?.inc ?? a.skills ?? [];
  if (skills.length) parts.push([skills.reduce((n, s) => n + near(o, s), 0) / skills.length, 2]);
  words(f.ind?.inc ?? a.industries, 1);
  words(f.func?.inc, 1);
  const places = f.loc?.inc ?? a.locations ?? [];
  if (places.length) parts.push([Math.max(...places.map(x => placeNear(o, x))), 2]);
  const langs = f.lang?.inc ?? a.languages ?? [];
  if (langs.length) {
    const held = langs.filter(l => p.languages?.includes(l)).length;
    parts.push([f.lang?.when === "all" ? held / langs.length : held ? 1 : 0, 2]);
  }
  const [min, max] = f.years ? rangeOf(f.years.range) : [a.yearsMin ?? null, null],
    years = Number(p.years) || 0;
  if (min != null || max != null) {
    const off = Math.max(0, (min ?? 0) - years, years - (max ?? 99));
    parts.push([off ? Math.max(0, 0.6 - off * 0.2) : 1, 3]);
  }
  const employers = f.comp?.inc ?? a.companies ?? [];
  if (employers.length)
    parts.push([employers.some(c => p.experience?.some(e => flat(e.company ?? "").includes(flat(c)))) ? 1 : 0, 4]);
  for (const id of ["school", "field", "pastco", "level", "seniority"]) {
    const inc = f[id]?.inc ?? [];
    if (inc.length) parts.push([inc.some(v => text(o).includes(flat(v))) ? 1 : 0.2, 1]);
  }
  for (const [id, x] of Object.entries(f))
    for (const v of x?.exc ?? [])
      if (id === "loc" ? placeNear(o, v) >= 0.8 : id === "lang" ? p.languages?.includes(v) : has(text(o), v))
        out = true;
  const weight = parts.reduce((n, [, w]) => n + w, 0);
  return {
    out,
    asks: weight > 0,
    /* of another trade altogether */ far: job != null && job < 0.3,
    near: weight ? parts.reduce((n, [x, w]) => n + x * w, 0) / weight : 0
  };
}
const NEAR = 0.62;
/** everybody the search finds, best first; `least`: when fewer are near, the nearest are added up to it */
export function find(a: Asked, least = 0): One[] {
  const all = pool()
    .map(one => ({ one, ...fit(one, a) }))
    .filter(x => x.asks && !x.out)
    .sort((x, y) => Number(x.far) - Number(y.far) || y.near - x.near);
  const found = all.filter(x => x.near >= NEAR && !x.far),
    trade = all.filter(x => !x.far);
  return (found.length >= least ? found : trade.length > 9 ? trade.slice(0, least) : all.slice(0, least)).map(
    x => x.one
  );
}
/** whether all the people found are near what was asked */
export const allNear = (a: Asked, n: number) => find(a).length >= n;
