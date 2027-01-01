/* A phrase typed in the search read as filters: the values of the columns, "not" and "without", years and other numbers,
   "no phone", and the words a list gives itself. What is left stays a word to look for. No page here. */
import { fold } from "../fold.ts";
import type { TFilter } from "./rules.ts";

export type Phrase = { say: string | RegExp; f: TFilter };
/** what a column offers the search */
export type Spoken = {
  id: string;
  l: string;
  t?: string;
  u?: string;
  options: string[];
};
export type Read = { f: TFilter[]; rest: string };

const FILLER = new Set(
  "a an the and or with in at of who has have speaks speaking living based people person that are is".split(" ")
);
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const NOT = "(?:\\b(not|without|no)\\s+)?";

export function readPhrase(text: string, cols: Spoken[], phrases: Phrase[] = []): Read {
  let rest = ` ${fold(text).replace(/[,;]/g, " ").replace(/\s+/g, " ")} `;
  const found: TFilter[] = [];
  const add = (f: TFilter) => {
    const same = found.find(x => x.c === f.c && x.op === f.op);
    if (!same) found.push(f);
    else if (f.op === "in" || f.op === "out") same.v = [...new Set([...[same.v].flat(), ...[f.v].flat()])];
    else found.push(f);
  };
  const take = (re: RegExp, use: (m: RegExpExecArray) => boolean) => {
    const m = re.exec(rest);
    if (!m) return false;
    if (!use(m)) return false;
    rest = `${rest.slice(0, m.index)} ${rest.slice(m.index + m[0].length)}`;
    return true;
  };

  for (const p of phrases) {
    const re = typeof p.say === "string" ? new RegExp(`(?<= )${esc(fold(p.say))}(?= )`) : p.say;
    take(re, () => {
      add({ ...p.f });
      return true;
    });
  }
  /* numbers with their unit or their column: "9 years", "under 6 years", "fit over 80", "5 to 9 years" */
  for (const c of cols.filter(x => x.t === "num")) {
    const names = [c.u, c.l].filter(Boolean).map(x => esc(fold(x ?? "")));
    if (!names.length) continue;
    const word = `(?:${names.join("|")})`,
      more = String.raw`(over|above|at least|more than|from|under|below|less than|at most)`,
      re = new RegExp(`(?<= )(?:${word} )?(?:${more} )?(\\d+)(?: ?(?:to|-) ?(\\d+))?\\+?(?: ${word})?(?= )`, "g");
    for (const m of [...rest.matchAll(re)]) {
      if (!new RegExp(word).test(m[0])) continue;
      const [said, how, a, b] = m;
      if (b) add({ c: c.id, op: "bt", v: [a, b] });
      else add({ c: c.id, op: /under|below|less|at most/.test(how ?? "") ? "lte" : "gte", v: a });
      rest = rest.replace(said, " ");
    }
  }
  /* "no phone", "without email": the column holds nothing */
  for (const c of cols) {
    take(new RegExp(`(?<= )(?:no|without) ${esc(fold(c.l))}(?= )`), () => {
      add({ c: c.id, op: "empty", v: "" });
      return true;
    });
  }
  /* the values of the columns, the longest first so that "project manager" is not read as "manager" */
  const values = cols
    .flatMap(c => c.options.map(o => ({ c: c.id, o, f: fold(o) })))
    .filter(x => x.f.length > 1)
    .sort((a, b) => b.f.length - a.f.length);
  for (const x of values) {
    while (
      take(new RegExp(`(?<= )${NOT}${esc(x.f)}(?= )`), m => {
        add({ c: x.c, op: m[1] ? "out" : "in", v: [x.o] });
        return true;
      })
    );
  }
  const left = rest
    .trim()
    .split(/\s+/)
    .filter(w => w && !FILLER.has(w));
  return { f: found, rest: found.length ? left.join(" ") : text.trim() };
}
