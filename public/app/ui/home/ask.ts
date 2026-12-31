/* The typed request: the words of the composer's own lists, matched by rule, nothing more. */
import type { Facts } from "./facts.ts";
import { DIM, fits, KIND_IDS, KINDS, MS, rowsOf, type Spec, set, vals } from "./query.ts";

const WORDS: { [m: string]: string[] } = {
  reach: ["funnel", "reached"],
  now: ["people"],
  rev: ["review"],
  rate: ["rate", "conversion", "share moved"],
  sel: ["selected", "selection"],
  int: ["interview"],
  score: ["score"],
  years: ["experience", "years"],
  rep: ["repl", "answers"],
  late: ["late"],
  task: ["task"],
  need: ["need", "open needs"],
  left: ["days left", "deadline", "closing"],
  crm: ["crm request", "crm"]
};
const KIND_WORDS: { [k: string]: string[] } = {
  flow: ["flow", "funnel"],
  steps: ["step"],
  figure: ["number", "figure"],
  cols: ["column"],
  bars: ["bar"],
  tiles: ["square", "tile"],
  line: ["line", "trend"],
  area: ["area"],
  ring: ["ring", "pie", "donut"],
  share: ["shares", "split bar"],
  dots: ["scatter", "dots"],
  table: ["table", "list"]
};
const longest = (of: { [k: string]: string[] }, text: string) =>
  Object.entries(of)
    .flatMap(([k, l]) => l.filter(w => text.includes(w)).map(w => [k, w.length] as const))
    .sort((a, b) => b[1] - a[1])[0]?.[0];

export function ask(F: Facts, base: Spec, typed: string): Spec | null {
  const t = ` ${typed.toLowerCase()} `,
    [head, ...rest] = t.split(/ by | per /);
  let s: Spec = structuredClone(base),
    n = 0;
  const m = longest(WORDS, head);
  if (m) {
    s = set({ ...s, f: {}, n: "", top: 0, goal: 0 }, { m });
    n++;
  }
  const dims = rest
    .map(r => Object.keys(DIM).find(d => r.trim().startsWith(DIM[d].n.toLowerCase())))
    .filter((d): d is string => !!d && MS[s.m].d.includes(d));
  if (dims[0]) {
    s = set(s, { by: dims[0] });
    n++;
  }
  if (dims[1]) s = set(s, { c: dims[1] });
  const word = longest(KIND_WORDS, m === "reach" && !/ as an? funnel/.test(t) ? t.replace("funnel", "") : t),
    k = KIND_IDS.find(x => x === word);
  if (k && !fits(s, k).no) {
    s = set(s, { k });
    n++;
  }
  const w = /(\d) weeks?/.exec(t);
  if (w && MS[s.m].time) {
    s.per = [1, 2, 4, 8].reduce((a, b) => (Math.abs(b - +w[1]) < Math.abs(a - +w[1]) ? b : a));
    n++;
  }
  for (const d of MS[s.m].d)
    for (const v of vals(F, d, rowsOf(F, { m: s.m, by: d }, null)))
      if (t.includes(v.toLowerCase()) || (d === "client" && t.includes(` ${v.split(" ")[0].toLowerCase()} `))) {
        s.f = { ...s.f, [d]: [v] };
        n++;
      }
  return n ? s : null;
}

export const understood = (s: Spec) =>
  [MS[s.m].n, s.by && DIM[s.by].n, s.c && DIM[s.c].n, ...Object.values(s.f ?? {}).flat(), KINDS[s.k][0]].filter(
    (x): x is string => !!x
  );
