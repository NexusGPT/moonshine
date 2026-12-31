/* What a search window holds and gives back: the values of the fields of the app's people search, by field id, and the sources. A window
   that edits a draft or a saved search works on a copy of the fields, made here. */

import type { SearchField } from "../../../../src/screen-types.ts";
import type { KeywordOffer, SearchFieldState } from "../../../../src/screen-types-search.ts";

export type FieldValue = SearchFieldState & { oi?: number; prof?: number; expr?: string };
/** the keywords also hold the names of their groups and the groups offered but not required */
export type Keyed = SearchField & { labels?: (string | null)[]; offered?: KeywordOffer[] | null };
/** a client's brief beside the sentence: a text file read on this computer; "" for a kind that is not read */
export type Brief = { name: string; text: string };
/** `say` and `brief`: what was typed under Description in a draft, kept for the next opening and for the need */
export type SearchValue = {
  fields: { [fieldId: string]: FieldValue };
  sources: string[];
  say?: string;
  brief?: Brief | null;
};

const holds = (g: Keyed) => !!(g.inc.length || g.exc.length || g.range || g.expr || g.offered?.length);

/** the values of the fields that hold one */
export function searchValue(groups: Keyed[], sources: Iterable<string>): SearchValue {
  const fields: SearchValue["fields"] = {};
  for (const g of groups.filter(holds))
    fields[g.id] = {
      inc: [...g.inc],
      exc: [...g.exc],
      range: g.range ? [...g.range] : null,
      ...(g.groups ? { groups: structuredClone(g.groups.filter(w => w.length)) } : {}),
      ...(g.labels ? { labels: g.labels.filter((_, i) => g.groups?.[i]?.length) } : {}),
      ...(g.offered?.length ? { more: structuredClone(g.offered) } : {}),
      ...(g.expr ? { expr: g.expr } : {}),
      ...(g.oi ? { oi: g.oi } : {}),
      ...(g.prof != null && g.levels ? { prof: g.prof } : {})
    };
  return { fields, sources: [...sources] };
}

/** a value written into the fields; a field the value does not name is emptied */
export function putValue(groups: Keyed[], v: SearchValue) {
  for (const g of groups) {
    const x = v.fields[g.id];
    g.inc = [...(x?.inc ?? [])];
    g.exc = [...(x?.exc ?? [])];
    g.range = x?.range ? x.range.map((n, i) => n ?? (i ? (g.max ?? 0) : (g.min ?? 0))) : null;
    if (g.range && !g.inc.length) g.inc = [rangeSaid(g, g.range)];
    g.expr = x?.expr;
    g.groups = x?.groups ? structuredClone(x.groups) : undefined;
    g.labels = x?.labels ? [...x.labels] : undefined;
    g.offered = x?.more ? structuredClone(x.more) : undefined;
    if (x?.oi != null) g.oi = x.oi;
    else if (g.opt) g.oi = 0;
    if (x?.prof != null) g.prof = x.prof;
  }
}

/** a copy of the fields with the value in it: nothing of the app changes while it is edited */
export function copyOf(groups: SearchField[], v: SearchValue): SearchField[] {
  const copy = groups.map(g => ({ ...g, sug: g.sug ? [...g.sug] : undefined, pin: undefined }));
  putValue(copy, v);
  return copy;
}

export const rangeSaid = (g: SearchField, [a, b]: number[]) =>
  b >= (g.max ?? Number.POSITIVE_INFINITY)
    ? `${a}${g.unit ? ` ${g.unit}` : ""} ${g.more ?? "or more"}`
    : `${a} to ${b}${g.unit ? ` ${g.unit}` : ""}`;
