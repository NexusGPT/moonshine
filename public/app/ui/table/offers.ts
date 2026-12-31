/* What the search offers while a person types: people by name, the values of the columns, the columns themselves, and the word
   a Tab would finish. No page here. */
import { fold } from "../fold.ts";
import type { Spoken } from "./phrases.ts";

export type Person = { id: string | number; name: string };
export type Offer =
  | { kind: "person"; id: string | number; label: string }
  | { kind: "value"; col: string; colName: string; label: string; n: number }
  | { kind: "field"; col: string; label: string };

/** the words being typed: the last one, and the last two ("project man") */
const tails = (text: string) => {
  const words = fold(text).split(/\s+/);
  return [words.slice(-2).join(" "), words[words.length - 1]].filter((w, i, all) => w && all.indexOf(w) === i);
};
const starts = (label: string, part: string) =>
  fold(label)
    .split(/\s+/)
    .some((_, i, w) => w.slice(i).join(" ").startsWith(part));

export function offersFor(p: {
  text: string;
  cols: Spoken[];
  people: Person[];
  count(col: string, value: string): number;
}): Offer[] {
  const q = fold(p.text).trim();
  if (!q) return p.cols.map(c => ({ kind: "field", col: c.id, label: c.l }));
  const parts = tails(p.text).filter(w => w.length > 1),
    fits = (label: string) => parts.some(w => starts(label, w));
  const people: Offer[] = p.people
    .filter(x => starts(x.name, q))
    .slice(0, 4)
    .map(x => ({ kind: "person", id: x.id, label: x.name }));
  const values = p.cols
    .flatMap(c => c.options.filter(fits).map(o => ({ kind: "value" as const, col: c.id, colName: c.l, label: o })))
    .map(o => ({ ...o, n: p.count(o.col, o.label) }))
    .filter(o => o.n > 0)
    .sort((a, b) => b.n - a.n)
    .slice(0, 6);
  const fields: Offer[] = p.cols.filter(c => fits(c.l)).map(c => ({ kind: "field", col: c.id, label: c.l }));
  return [...values, ...people, ...fields.slice(0, 3)];
}

/** the text with its last words finished by the first value or column they start; null when there is nothing to finish */
export function finish(text: string, cols: Spoken[]): string | null {
  for (const part of tails(text)) {
    if (part.length < 2) continue;
    const all = [...cols.flatMap(c => c.options), ...cols.map(c => c.l)],
      hit = all.find(o => fold(o).startsWith(part) && fold(o) !== part);
    if (hit) return `${text.slice(0, text.length - part.length)}${hit.toLowerCase()} `;
  }
  return null;
}
