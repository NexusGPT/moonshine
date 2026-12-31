/* What words would change in a search (tweak.tsx): the fields they were read as, set beside the fields it has. */
import type { SearchFieldState } from "../../../../src/screen-types.ts";
import type { SearchValue } from "./values.ts";

export type Change = [mark: "+" | "−", field: string, value: string];

/** the search with what was read added to it: a value left out leaves the ones kept in, and a range takes the old one's place */
export function merged(now: SearchValue, read: { [fieldId: string]: SearchFieldState }): SearchValue {
  const fields: SearchValue["fields"] = structuredClone(now.fields);
  for (const [id, v] of Object.entries(read)) {
    const had = fields[id] ?? { inc: [], exc: [], range: null },
      out = v.exc ?? [],
      inc = [...new Set([...had.inc, ...v.inc])].filter(x => !out.includes(x)),
      next = { ...had, inc, exc: [...new Set([...had.exc, ...out])].filter(x => !v.inc.includes(x)) };
    if (v.range) Object.assign(next, { range: v.range, inc: v.inc });
    if (had.groups) {
      const added = v.inc.filter(x => !had.inc.includes(x));
      next.groups = [...had.groups.map(g => g.filter(x => !out.includes(x))), ...added.map(x => [x])];
      next.labels = had.labels ? [...had.labels, ...added.map(() => null)] : undefined;
    }
    fields[id] = next;
  }
  return { ...now, fields };
}

export function changesOf(a: SearchValue, b: SearchValue): Change[] {
  const out: Change[] = [];
  for (const id of new Set([...Object.keys(a.fields), ...Object.keys(b.fields)])) {
    const said = (v: SearchValue) => [...(v.fields[id]?.inc ?? []), ...(v.fields[id]?.exc ?? []).map(x => `not ${x}`)];
    const was = said(a),
      is = said(b);
    out.push(...is.filter(x => !was.includes(x)).map((x): Change => ["+", id, x]));
    out.push(...was.filter(x => !is.includes(x)).map((x): Change => ["−", id, x]));
  }
  return out;
}

/** what the sentence adds to a search as it is typed. A change made by hand always wins: a value added by hand stays, and one the
    person took out is not brought back by the next letter. `added` is what the sentence put in last time, `refused` what was taken
    out; both are kept by the caller. */
export function typedOn(
  now: SearchValue,
  read: { [fieldId: string]: SearchFieldState },
  added: Map<string, string[]>,
  refused: Set<string>
): SearchValue {
  const fields: SearchValue["fields"] = structuredClone(now.fields);
  for (const [id, was] of added) {
    const has = new Set([...(fields[id]?.inc ?? []), ...(fields[id]?.exc ?? [])]);
    for (const x of was) if (!has.has(x)) refused.add(`${id} ${x}`);
  }
  for (const id of new Set([...added.keys(), ...Object.keys(read)])) {
    const had = fields[id] ?? { inc: [], exc: [], range: null },
      was = added.get(id) ?? [],
      want = read[id],
      keep = (list: string[]) => list.filter(x => !was.includes(x)),
      take = (list: string[]) => list.filter(x => !refused.has(`${id} ${x}`)),
      next = { ...had, inc: keep(had.inc), exc: keep(had.exc) },
      inc = take(want?.inc ?? []).filter(x => !next.inc.includes(x) && !next.exc.includes(x)),
      exc = take(want?.exc ?? []).filter(x => !next.inc.includes(x) && !next.exc.includes(x));
    next.inc = [...next.inc, ...inc];
    next.exc = [...next.exc, ...exc];
    if (want?.range && (inc.length || !had.range)) next.range = want.range;
    else if (!next.inc.length && was.length) next.range = null;
    if (had.groups) {
      const words = [...had.groups.map(g => g.filter(x => next.inc.includes(x))), ...inc.map(x => [x])];
      next.labels = had.labels ? words.map((_, i) => had.labels?.[i] ?? null) : undefined;
      next.groups = words.filter(g => g.length);
    }
    if (next.inc.length || next.exc.length || next.range) fields[id] = next;
    else delete fields[id];
    added.set(id, [...inc, ...exc]);
  }
  return { ...now, fields };
}
