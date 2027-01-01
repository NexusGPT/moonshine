/* The search of the Inbox: what a conversation can be filtered by, and which conversations the words and the tags keep. */
import { fold } from "../fold.ts";
import type { Thread } from "./types.ts";

export type Facet = "need" | "mean" | "own" | "chan" | "seq" | "is";
export type Tagged = { f: Facet; v: string[] };
export type Values = (f: Facet, t: Thread) => string[];

export const FACETS: { id: Facet; label: string; icon: string }[] = [
  { id: "need", label: "Need", icon: "briefcase" },
  { id: "mean", label: "Answer", icon: "message-circle-question" },
  { id: "own", label: "Held by", icon: "user-check" },
  { id: "chan", label: "Channel", icon: "radio-tower" },
  { id: "seq", label: "Sequence", icon: "workflow" },
  { id: "is", label: "State", icon: "circle-dot" }
];
export const facetOf = (id: Facet) => FACETS.find(f => f.id === id) ?? FACETS[0];

export const tagsKeep = (t: Thread, tags: Tagged[], values: Values) =>
  tags.every(x => {
    const has = values(x.f, t);
    return x.v.some(v => has.includes(v));
  });
export const wordsKeep = (said: string, q: string) => {
  const all = fold(said);
  return fold(q.trim())
    .split(/\s+/)
    .every(w => !w || all.includes(w));
};

export type Offer =
  | { kind: "value"; f: Facet; v: string; n: number }
  | { kind: "person"; t: Thread; name: string; n: number };

/** what the typed words offer: the values that hold them, then the people; one facet's values when it is open */
export function offers(
  list: Thread[],
  tags: Tagged[],
  q: string,
  open: Facet | null,
  values: Values,
  nameOf: (t: Thread) => string
): Offer[] {
  const words = fold(q.trim()),
    kept = list.filter(t => tagsKeep(t, tags, values)),
    of = (f: Facet) =>
      [...new Set(list.flatMap(t => values(f, t)))]
        .filter(v => !tags.some(x => x.f === f && x.v.includes(v)) && fold(v).includes(words))
        .map((v): Offer => ({ kind: "value", f, v, n: kept.filter(t => values(f, t).includes(v)).length }));
  if (open) return of(open);
  if (!words) return [];
  const people = kept
    .filter(t => fold(nameOf(t)).includes(words))
    .slice(0, 4)
    .map((t): Offer => ({ kind: "person", t, name: nameOf(t), n: 0 }));
  return [...FACETS.flatMap(f => of(f.id)).slice(0, 6), ...people];
}
