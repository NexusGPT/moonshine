/* What a big table of the app (table.tsx) does to its lines: filter, sort, find, count. No drawing and no page here. */
import { fold } from "../fold.ts";

/** the value of a column for one line */
export type TCell = string | number | string[] | null | undefined;
export type TFilter = { c: string; op: string; v: string | string[] };
export type TSort = { k: string; d: number };
export type TView = {
  f: TFilter[];
  sort: TSort[];
  group: string | null;
  hide: string[];
  /* the arrangement of a table whose cells are edited; a saved view holds the parts it changes */
  order?: string[];
  wd?: { [colId: string]: number };
  /** how many columns after the name stay in place when the table moves sideways */
  pin?: number;
  /** the figure under a column */
  calc?: { [colId: string]: string };
  /** the own names of columns */
  lab?: { [colId: string]: string };
  /** 1: one row of text a line */
  den?: number;
  /** the own order of the lines, by id */
  ord?: string[];
  /** 1 or -1: the order of the groups */
  gd?: number;
};
/** menu: a view that stands in the menu beside the tabs, and has a tab only while it is open */
export type TSaved = {
  id: string;
  name: string;
  ic?: string;
  mine?: boolean;
  menu?: boolean;
  /** the explained word of its tab, "<page>:<id>" */
  say?: string;
  st: TView;
};
/** what the database keeps for one table */
export type TStored = {
  f: TFilter[];
  sort: TSort[];
  group: string | null;
  hide: string[];
  order: string[];
  wd: { [colId: string]: number };
  view: string;
  coll: string[];
  gone: (string | number)[];
  mine: TSaved[];
  /** what each view was left as, the order of the tabs */
  vs?: { [viewId: string]: TView };
  tabs?: string[];
};
/** the part of a column the rules read */
export type Values<R> = {
  id: string;
  l: string;
  t?: string;
  u?: string;
  opts?: string[];
  /** whether nobody can have a number yet: a line without one is then no reason to keep it out. Not said: so it is */
  held?: () => boolean;
  v: (r: R) => TCell;
};

export const OPS: { [type: string]: string[][] } = {
  text: [
    ["has", "contains"],
    ["not", "does not contain"],
    ["empty", "is empty"],
    ["full", "is not empty"]
  ],
  list: [
    ["has", "contains"],
    ["not", "does not contain"],
    ["empty", "is empty"]
  ],
  enum: [
    ["in", "is"],
    ["out", "is not"]
  ],
  num: [
    ["gte", "at least"],
    ["lte", "at most"],
    ["eq", "equal to"]
  ]
};
export const OPL = Object.fromEntries(Object.values(OPS).flat());

export const has = (v: TCell, q: string | string[]) =>
  Array.isArray(v) ? v.some(x => fold(x).includes(fold(q))) : fold(v).includes(fold(q));
const empty = (v: TCell) => (Array.isArray(v) ? !v.length : v == null || v === "");
/** the values of one line in a column, as the filters compare them */
export const valuesOf = <R>(c: Values<R>, r: R) => [c.v(r)].flat().map(String);

export function test<R>(c: Values<R>, f: TFilter, r: R) {
  const v = c.v(r),
    vs = [f.v].flat();
  /* a number held back (a score while the criteria are not confirmed: null) leaves a number filter off */
  if (v === null && (f.op === "gte" || f.op === "lte" || f.op === "eq")) return !vs[0] || (c.held?.() ?? true);
  switch (f.op) {
    case "in":
      /* nothing is picked yet: the filter holds nobody back */
      return !vs.length || valuesOf(c, r).some(x => vs.includes(x));
    case "out":
      return !valuesOf(c, r).some(x => vs.includes(x));
    case "al":
      return vs.every(x => valuesOf(c, r).includes(x));
    case "bt":
      return Number(v) >= +vs[0] && Number(v) <= +(vs[1] ?? vs[0]);
    case "has":
      return f.v === "" || has(v, f.v);
    case "not":
      return f.v === "" || !has(v, f.v);
    case "empty":
      return empty(v);
    case "full":
      return !empty(v);
    case "gte":
      return f.v === "" || Number(v) >= +f.v;
    case "lte":
      return f.v === "" || Number(v) <= +f.v;
    case "eq":
      return f.v === "" || Number(v) === +f.v;
  }
  return true;
}

/** the order of two lines in one column: a list of steps in its own order, numbers as numbers, the rest by letter */
export function compare<R>(c: Values<R>, a: R, b: R) {
  const u = c.v(a),
    v = c.v(b);
  if (c.opts && c.t === "enum") return c.opts.indexOf(String(u)) - c.opts.indexOf(String(v));
  if (typeof u === "number" && typeof v === "number") return u - v;
  return fold(u) < fold(v) ? -1 : fold(u) > fold(v) ? 1 : 0;
}

/** the values a column can be filtered by */
export const optionsOf = <R>(c: Values<R>, rows: R[]) =>
  c.opts ? [...c.opts] : [...new Set(rows.flatMap(r => valuesOf(c, r)))].filter(Boolean).sort();

/** how many lines hold each value of a column, all of them counted in one read of the lines */
export function countsOf<R>(c: Values<R>, rows: R[]) {
  const n = new Map<string, number>();
  for (const r of rows) for (const v of new Set(valuesOf(c, r))) n.set(v, (n.get(v) ?? 0) + 1);
  return n;
}

/** a cell of a file; words that start like a formula get a quote before them, so that no spreadsheet runs them */
export const csvCell = (v: TCell | undefined) => {
  const said = Array.isArray(v) ? v.join("; ") : v,
    text = typeof said === "string" && /^[=+\-@\t\r]/.test(said) ? `'${said}` : String(said ?? "");
  return `"${text.replaceAll('"', '""')}"`;
};
/** a whole file; without the mark at its start Excel reads every accent wrong */
export const csvOf = (lines: TCell[][]) => `\uFEFF${lines.map(cells => cells.map(csvCell).join(",")).join("\n")}`;
