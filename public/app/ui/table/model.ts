/* The state of one big table and what can be done to it: find, filter, sort, group, pick columns, tick lines, keep views, make a
   file. table.tsx draws it; each call changes the state, keeps it for the person and asks the page to draw again. */
import { fieldColumns, type OwnFields } from "../fields/columns.ts";
import type { FileValue } from "../fields/store.ts";
import { fold } from "../fold.ts";
import {
  fromView,
  handOver,
  listOf,
  readLayout,
  readList,
  readTable,
  toView,
  writeLayout,
  writeList,
  writeTable
} from "../views/store.ts";
import { type Change, type Edit, writer } from "./change.ts";
import { isEmpty, type Kind, type Option } from "./kinds.ts";
import type { Phrase } from "./phrases.ts";
import {
  compare,
  countsOf,
  has,
  OPS,
  optionsOf,
  type TCell,
  type TFilter,
  type TSaved,
  type TSort,
  type TView,
  test,
  type Values
} from "./rules.ts";

export type { Change, Edit };
export type Id = string | number;
export type Col<R> = Values<R> & {
  /** the category it stands under in the menu of columns */
  g: string;
  w: number;
  /** a filter of its own beside the search */
  quick?: boolean;
  /** the lines can be grouped by it */
  group?: boolean;
  /** whether a line has something to show in it: the column stands once a line read has, or once it sorts or filters */
  full?(r: R): boolean;
  /** takes the room of the columns left out */
  grow?: boolean;
  /** the words of its two sort orders, the high end first */
  dir?: [string, string];
  /* the typed cell (docs/TABLE.md) */
  kind?: Kind;
  icon?: string;
  /** the smallest width */
  min?: number;
  /** changes the line in memory; without it the column is read only */
  set?(r: R, value: TCell): void;
  /** writes what changed, once per action */
  save?(changes: Change<R>[]): void | Promise<void>;
  options?(): (Option | string)[];
  /** a value that is not one of the options may be typed */
  free?: boolean;
  check?(text: string): string;
  /** read only: where the value comes from */
  from?: string | ((r: R) => string);
  see?: { label: string; open(r: R): void };
  /** a press on a cell of it opens the line, as a press on the name does */
  opens?: boolean;
  /** the explained word of its head, "<page>:<id>" (say/<page>.ts), and the line under it */
  say?: string;
  sayLine?: string;
  /** what a cell of it explains: its word and the line's own fact */
  sayCell?(r: R): { say: string; line: string } | undefined;
  /** a field the agency added itself: it can be renamed, retyped and deleted */
  field?: boolean;
  /** a column of type "file": the file of a line, and another one in its place */
  file?: { held(r: R): FileValue | null; put(r: R, v: FileValue | null): void };
};
/** what a remote table is asked */
export type Question = { q: string; f: TFilter[]; sort: TSort[]; view: string };
/** the lines come from the server, a page at a time: it finds, filters, sorts and counts */
export type Remote<R> = {
  /** the lines read so far, in the order of the answer */
  rows(): R[];
  /** how many lines match; null before the first answer */
  found(): number | null;
  all(): number;
  /** null while the server has not said it */
  viewCount(id: string): number | null;
  /** why the last question has no answer; "" when it has one */
  failed(): string;
  ask(s: Question): void;
  more(): void;
  /** the values of a column among the lines found, the most frequent first; null when a newer question replaced this one */
  values(col: string, word: string, s: Question): Promise<{ v: string; n: number }[] | null>;
  /** a line read before, whatever the question was */
  line(id: Id): R | undefined;
  /** every line that matches, for a file */
  every(): Promise<R[]>;
  /** the columns it can filter by and sort by */
  filter: string[];
  sort: string[];
  /** sorted lines can stand in parts that are sorted apart; null when they do not */
  parts(): { of(r: R): string; size(part: string): number } | null;
  /** the columns the lines can be grouped by right now, through parts(); without it a server list offers no grouping */
  grouped?(): string[];
};
export type Spec<R> = {
  id: string;
  title: string;
  /** the start of the name of an exported file */
  file: string;
  noun: [one: string, many: string];
  /** what the empty search says it looks in */
  findIn?: string;
  cols(): Col<R>[];
  /** the first column: always shown, in its place while the others move sideways */
  name: { l: string; g: string; w: number; say?: string; v(r: R): string; q?(r: R): string };
  rows(): R[];
  key(r: R): Id;
  tie?(a: R, b: R): number;
  /** when the first sort is by `col`, a higher number goes after the others */
  last?: { col: string; is(r: R): number };
  /** goes after the others in every sort */
  always?(r: R): boolean;
  /** counted, and shown only when a filter asks for it */
  hidden?(r: R, f: TFilter[]): boolean;
  views: [TSaved, ...TSaved[]];
  /** the views are the steps a line goes through on this page: each keeps its tab, also with nothing in it */
  steps?: boolean;
  /** the column that can be changed in place and for every ticked line */
  edits?: string;
  edit?(ids: Id[], value: string, bulk: boolean): string | undefined;
  /** false, or a promise of false, stops the change */
  beforeEdit?(ids: Id[], value: string): boolean | Promise<boolean>;
  remove?(ids: Id[]): void;
  remote?: Remote<R>;
  open(id: Id): void;
  redraw(): void;
  /** cells are selected and edited, and a press on the name opens the line */
  cells?: boolean;
  /** the fields the agency added itself stand as columns */
  fields?: OwnFields<R>;
  /** words of this list the search reads as filters */
  phrases?: Phrase[];
  /** the actions of this list on a right click */
  menu?(rows: R[]): { label: string; icon?: string; on(): void }[];
  /** a line under the head of the table */
  note?: string;
  /** the list shows cards or a table on a wide screen too, with a switch: the one it starts with */
  layouts?: "cards" | "table";
  /** says something in passing */
  say?(words: string): void;
};

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const viewKey = (v: TView) => JSON.stringify([v.f || [], v.sort || [], v.group || null, [...(v.hide || [])].sort()]);
/** the lines drawn at first, and how many more come as the person scrolls */
export const BATCH = 60;

type State = {
  /** the words in the search */
  q: string;
  f: TFilter[];
  sort: TSort[];
  group: string | null;
  /** the groups that are folded */
  coll: Set<string>;
  hide: Set<string>;
  order: string[];
  wd: { [colId: string]: number };
  tick: Set<Id>;
  view: string;
  /** the menu that is open: "cols", "sort", "filter", "group", "export", "save", "edit" or "remove" */
  menu: string | null;
  /** the line the keys J and K are on */
  foc: Id | null;
  limit: number;
  saved: TSaved[];
  pin: number;
  calc: { [colId: string]: string };
  lab: { [colId: string]: string };
  den: number;
  ord: string[];
  gd: number;
  tabs: string[];
  vs: { [viewId: string]: TView };
};

export function tableModel<R>(spec: Spec<R>) {
  const S: State = {
    q: "",
    f: [],
    sort: [],
    group: null,
    coll: new Set(),
    hide: new Set(),
    order: [],
    wd: {},
    tick: new Set(),
    view: spec.views[0].id,
    menu: null,
    foc: null,
    limit: BATCH,
    saved: clone<TSaved[]>(spec.views),
    pin: 0,
    calc: {},
    lab: {},
    den: 0,
    ord: [],
    gd: 1,
    tabs: [],
    vs: {}
  };

  const { cells } = spec;
  const snap = (): TView => ({
    f: clone(S.f),
    sort: clone(S.sort),
    group: S.group,
    hide: [...S.hide],
    ...(cells
      ? {
          order: [...S.order],
          wd: { ...S.wd },
          pin: S.pin,
          calc: { ...S.calc },
          lab: { ...S.lab },
          den: S.den,
          ord: [...S.ord],
          gd: S.gd
        }
      : {})
  });
  const viewOf = (id: string) => S.saved.find(v => v.id === id) ?? S.saved[0];
  /** the arrangement of a view as it was left, or as it starts */
  function arrange(st: TView) {
    S.f = clone(st.f || []);
    S.sort = clone(st.sort || []);
    S.group = st.group || null;
    S.hide = new Set(st.hide || []);
    if (!cells) return;
    S.order = [...(st.order || [])];
    S.wd = { ...(st.wd || {}) };
    S.pin = st.pin || 0;
    S.calc = { ...(st.calc || {}) };
    S.lab = { ...(st.lab || {}) };
    S.den = st.den || 0;
    S.ord = [...(st.ord || [])];
    S.gd = st.gd || 1;
  }
  function apply(v: TSaved) {
    S.view = v.id;
    arrange((cells && S.vs[v.id]) || v.st);
    S.coll = new Set();
    S.limit = BATCH;
  }
  apply(S.saved[0]);

  /* the filters, columns, widths and views of a table are kept per person (views/store.ts). A table with cells of one of the
     lists keeps them as views of "ui.views"; any other table as before */
  const list = cells ? listOf(spec.id) : undefined;
  const own = () => (spec.fields ? fieldColumns(spec.fields) : []);
  const colIds = () => cols().map(c => c.id);
  function persist() {
    if (cells) S.vs[S.view] = snap();
    if (list) {
      const ids = colIds(),
        /* the order of the tabs is the order of the list; a view as it started is not written, unless its place changed */
        order = [...new Set([...S.tabs, ...S.saved.map(v => v.id)])],
        views = order.flatMap(id => {
          const v = S.saved.find(x => x.id === id),
            st = v && (S.vs[id] ?? (v.mine || S.tabs.length ? v.st : null));
          return v && st ? [toView(id, v.name, st, ids, id === S.view ? [...S.coll] : [])] : [];
        });
      return writeList(list, { current: S.view, views });
    }
    const gone = readTable(spec.id)?.gone ?? [];
    writeTable(spec.id, {
      ...snap(),
      order: [...S.order],
      wd: { ...S.wd },
      view: S.view,
      coll: [...S.coll],
      /* the people an older version took out by their place: kept as they were, read by nothing here */
      gone,
      mine: clone(S.saved.filter(v => v.mine)),
      ...(cells ? { vs: clone(S.vs), tabs: [...S.tabs] } : {})
    });
  }
  function restoreList(name: NonNullable<typeof list>) {
    const ids = colIds(),
      r = readList(name) ?? handOver(name, ids);
    if (!r) return;
    S.saved = clone<TSaved[]>(spec.views);
    S.vs = {};
    for (const v of r.views) {
      const st = fromView(v, ids);
      if (S.saved.some(x => x.id === v.id)) S.vs[v.id] = st;
      else S.saved.push({ id: v.id, name: v.n, ic: "bookmark", mine: true, st });
    }
    /* views of mine alone say nothing of an order: the order is read only when a built-in one was moved or changed */
    /* an order of the tabs is read only when the person made one: views kept in the order they start say nothing of it, or
       the one view that was opened would stand first at every later load */
    const kept = r.views.map(v => v.id),
      start = S.saved.map(v => v.id);
    S.tabs = kept.some((id, i) => i > 0 && start.indexOf(id) < start.indexOf(kept[i - 1] ?? "")) ? kept : [];
    apply(viewOf(r.current ?? spec.views[0].id));
    S.coll = new Set(r.views.find(v => v.id === S.view)?.folded ?? []);
  }
  function restore() {
    if (list) return restoreList(list);
    const r = readTable(spec.id);
    if (!r) return;
    S.saved = [...clone<TSaved[]>(spec.views), ...clone(r.mine || [])];
    S.vs = clone(r.vs || {});
    S.tabs = [...(r.tabs || [])];
    apply(viewOf(r.view));
    S.f = clone(r.f || []);
    S.sort = clone(r.sort || []);
    S.group = r.group || null;
    S.hide = new Set(r.hide || []);
    S.order = [...(r.order || [])];
    S.wd = { ...(r.wd || {}) };
    S.coll = new Set(r.coll || []);
  }
  restore();

  let picked: "cards" | "table" | undefined;
  /** the filters a built-in view is made of; a view the person saved shows its filters as their own */
  const viewFilters = () => {
    const v = viewOf(S.view);
    return cells && !v.mine ? (v.st.f ?? []) : [];
  };
  const { remote } = spec;
  let asked = "";
  /** asks the server when the question changed, or again when what it goes by did */
  function ask(again = false) {
    if (!remote) return;
    const now: Question = { q: S.q, f: S.f, sort: S.sort, view: S.view },
      key = JSON.stringify(now);
    if (key === asked && !again) return;
    asked = key;
    remote.ask(clone(now));
  }

  /** keeps what changed and draws the page again */
  const done = () => {
    persist();
    ask();
    spec.redraw();
  };
  const change = (what: () => void) => {
    what();
    S.limit = BATCH;
    done();
  };

  /** the columns in the person's order; with cells a column stands anywhere, without it inside its category only */
  function cols(): Col<R>[] {
    const all = [...spec.cols(), ...own()].map(c => (S.lab[c.id] ? { ...c, l: S.lab[c.id] } : c)),
      place = (c: Col<R>) => {
        const i = S.order.indexOf(c.id);
        return i < 0 ? 1000 + all.indexOf(c) : i;
      };
    if (cells) return [...all].sort((a, b) => place(a) - place(b));
    return [...new Set(all.map(c => c.g))].flatMap(g => all.filter(c => c.g === g).sort((a, b) => place(a) - place(b)));
  }
  const nameCol: Values<R> = { id: "name", l: spec.name.l, t: "text", v: r => spec.name.v(r) };
  const colOf = (C: Values<R>[], id: string) => (id === "name" ? nameCol : C.find(c => c.id === id));

  function lines(C: Col<R>[], all: R[], view: Pick<TView, "f" | "sort"> = S, q = S.q) {
    const filters = view.f.flatMap(f => {
        const c = colOf(C, f.c);
        return c ? [{ c, f }] : [];
      }),
      sorts = view.sort.flatMap(s => {
        const c = colOf(C, s.k);
        return c ? [{ c, d: s.d }] : [];
      }),
      words = C.filter(c => c.t && c.t !== "num"),
      last = spec.last && view.sort[0]?.k === spec.last.col ? spec.last : null,
      /* the own order, by id: looked up, not searched, however long the list */
      owned = cells && !sorts.length && S.ord.length ? new Map(S.ord.map((id, i) => [id, i])) : null,
      /* with cells every word typed has to be somewhere in the line, in any order */
      asked = cells ? q.split(/[\s,]+/).filter(Boolean) : [q],
      found = (r: R) => asked.every(w => has((spec.name.q ?? spec.name.v)(r), w) || words.some(c => has(c.v(r), w)));
    return all
      .filter(r => filters.every(({ c, f }) => test(c, f, r)) && (!q || found(r)) && !spec.hidden?.(r, view.f))
      .sort((a, b) => {
        const end =
          Number(spec.always?.(a) ?? 0) - Number(spec.always?.(b) ?? 0) || (last ? last.is(a) - last.is(b) : 0);
        if (end) return end;
        for (const { c, d } of sorts) {
          /* an empty value goes to the end, whichever way the column is sorted */
          if (cells) {
            const gap = Number(isEmpty(c.v(a))) - Number(isEmpty(c.v(b)));
            if (gap) return gap;
          }
          const x = compare(c, a, b);
          if (x) return x * d;
        }
        if (owned) {
          /* a line that joined after the order was made goes to the end */
          const at = (r: R) => owned.get(String(spec.key(r))) ?? owned.size,
            x = at(a) - at(b);
          if (x) return x;
        }
        return spec.tie?.(a, b) ?? 0;
      });
  }

  /** the columns a line had something in: once drawn, a column stays, whatever is searched next */
  const had = new Set<string>();
  const ROOM = 200;

  /** what is on screen now: worked out once per drawing */
  function look() {
    const C = cols(),
      all = remote ? remote.rows() : spec.rows(),
      rows = remote ? all : lines(C, all),
      part = remote?.parts() ?? null,
      bare = new Set<string>(),
      groupCol: Col<R> | undefined = part
        ? { id: "part", l: "", g: "", w: 0, v: part.of }
        : S.group
          ? C.find(c => c.id === S.group)
          : undefined,
      groups = new Map<string, R[]>();
    if (groupCol) {
      const order = part ? [] : optionsOf(groupCol, all),
        place = (k: string) => (order.includes(k) ? order.indexOf(k) : 999);
      const by = new Map<string, R[]>();
      for (const r of rows) {
        const k = cells ? String([groupCol.v(r)].flat()[0] ?? "") : String(groupCol.v(r));
        const rs = by.get(k);
        if (rs) rs.push(r);
        else by.set(k, [r]);
      }
      for (const k of [...by.keys()].sort((a, b) => (place(a) - place(b) || a.localeCompare(b)) * (cells ? S.gd : 1)))
        groups.set(k, by.get(k) ?? []);
    }
    for (const c of C) {
      if (!c.full || had.has(c.id)) continue;
      if (all.some(c.full)) had.add(c.id);
      else if (all.length && !S.f.some(f => f.c === c.id) && !S.sort.some(s => s.k === c.id)) bare.add(c.id);
    }
    const mine = C.filter(c => !S.hide.has(c.id)),
      room = Math.min(
        ROOM,
        mine.reduce((sum, c) => sum + (bare.has(c.id) ? c.w : 0), 0)
      );
    shown = groupCol ? [...groups].flatMap(([k, rs]) => (S.coll.has(k) ? [] : rs)) : rows;
    return {
      C,
      all,
      rows,
      /** how many lines match, and how many there are */
      found: remote ? (remote.found() ?? 0) : rows.length,
      total: remote ? remote.all() : all.length,
      wait: remote ? remote.found() === null : false,
      /** how many lines a group holds, those not read yet with them */
      sizeOf: (k: string) => part?.size(k) ?? groups.get(k)?.length ?? 0,
      groupCol,
      groups,
      shown,
      vis: mine.filter(c => !bare.has(c.id)).map(c => (c.grow ? { ...c, w: c.w + room } : c)),
      /** the columns left out while no line has anything in them */
      bare,
      rank: new Map(remote ? [] : [...all].sort(spec.tie ?? (() => 0)).map((r, i) => [spec.key(r), i + 1])),
      changed: viewKey(snap()) !== viewKey(viewOf(S.view).st)
    };
  }
  let shown: R[] = [];

  const countOf = (v: TSaved, C: Col<R>[], all: R[]) =>
    remote
      ? remote.viewCount(v.id)
      : lines(C, all, { f: (cells && S.vs[v.id]?.f) || v.st.f || [], sort: [] }, "").length;
  /** the rules a filter on a column can have; the server knows "is", and a number's two bounds */
  const opsOf = (t = "text") =>
    !remote ? OPS[t] : t === "num" ? OPS.num.filter(([op]) => op !== "eq") : [["in", "is"]];
  const quick = (id: string) => S.f.find(f => f.c === id && f.op === "in");

  function setFilter(i: number, patch: Partial<TFilter>) {
    const f = { ...S.f[i], ...patch },
      c = colOf(spec.cols(), f.c);
    if (patch.c && c) {
      f.op = opsOf(c.t)[0][0];
      f.v = f.op === "in" ? [] : "";
    }
    if ((f.op === "in" || f.op === "out") && !Array.isArray(f.v)) f.v = [f.v];
    change(() => S.f.splice(i, 1, f));
  }

  /** the values of a column that hold `word`, each with how many lines have it */
  function holding(c: Col<R>, all: R[], word: string) {
    const n = countsOf(c, all);
    return optionsOf(c, all)
      .filter(o => fold(o).includes(fold(word)))
      .map(o => ({ v: o, n: n.get(o) ?? 0 }));
  }

  /** what the words typed could also mean: a value of a column, or the word in one column */
  function suggest(C: Col<R>[], all: R[]) {
    if (!S.q || remote) return [];
    const values = C.filter(c => c.t === "enum").flatMap(c =>
        holding(c, all, S.q).map(x => ({ c: c.id, l: c.l, op: "in", ...x }))
      ),
      words = [nameCol, ...C.filter(c => c.t === "text" || c.t === "list")]
        .map(c => ({ c: c.id, l: c.l, op: "has", v: S.q, n: all.filter(r => has(c.v(r), S.q)).length }))
        .filter(s => s.n);
    return [...values, ...words].slice(0, 6);
  }

  /** the change of the editable column, once the page has agreed to it */
  async function edit(ids: Id[], value: string, bulk: boolean, keepTicks = false) {
    S.menu = null;
    const yes = spec.beforeEdit?.(ids, value) ?? true;
    /* the page answers at once unless it asks the person something: then the menu closes under the question */
    if (yes instanceof Promise) spec.redraw();
    if (!(yes instanceof Promise ? await yes.catch(() => false) : yes)) return null;
    const said = spec.edit?.(ids, value, bulk);
    if (bulk && !keepTicks) S.tick = new Set();
    done();
    return (
      said || (bulk ? `${ids.length} ${spec.noun[ids.length === 1 ? 0 : 1]} moved to ${value}` : `Moved to ${value}`)
    );
  }

  /** how many sorts can follow each other */
  const most = remote ? 1 : cells ? 5 : 3;

  /* ---------- cells: values written, and what can be taken back ---------- */
  const rowsNow = () => (remote ? remote.rows() : spec.rows());
  const changes = writer<R>({
    line: id => rowsNow().find(r => spec.key(r) === id) ?? remote?.line(id),
    column: id => cols().find(c => c.id === id),
    changed: () => spec.redraw(),
    refused: why => spec.say?.(why)
  });
  /** a change of the arrangement, which can be taken back */
  function lay(what: () => void) {
    const before = snap(),
      view = S.view;
    what();
    const after = snap();
    if (JSON.stringify(before) === JSON.stringify(after)) return spec.redraw();
    const to = (st: TView) => () => {
      S.view = view;
      arrange(st);
      done();
    };
    changes.step({ undo: to(before), redo: to(after) });
    done();
  }
  /** the columns shown, in order: what a column is moved and hidden among */
  const shownIds = () =>
    cols()
      .filter(c => !S.hide.has(c.id))
      .map(c => c.id);
  /** the order with `ids` as the shown ones; the hidden keep their places after them */
  const reorder = (ids: string[]) => {
    S.order = [
      ...ids,
      ...cols()
        .map(c => c.id)
        .filter(id => !ids.includes(id))
    ];
  };
  const lineOf = (r: R, vis: Col<R>[]): TCell[] => [spec.name.v(r), ...vis.map(c => c.v(r))];
  /** the lines and columns of a file: those of the view, or the ticked ones */
  async function sheet(which: "view" | "ticked") {
    const { all, rows, vis } = look(),
      ticked = () =>
        remote ? [...S.tick].flatMap(id => remote.line(id) ?? []) : all.filter(r => S.tick.has(spec.key(r))),
      rs = which === "ticked" ? ticked() : remote ? await remote.every() : rows;
    return { head: [spec.name.l, ...vis.map(c => c.l)], lines: rs.map(r => lineOf(r, vis)), cols: vis, rows: rs };
  }

  /** "1 person", "1,204 people" */
  const many = (n: number) => `${n.toLocaleString("en-GB")} ${spec.noun[n === 1 ? 0 : 1]}`;
  return {
    spec,
    many,
    state: S,
    /** whether a filter is one the open view is made of: it shows no tag, and clearing keeps it */
    ofView: (f: TFilter) =>
      /* by its parts: a stored copy comes back with its keys in another order */
      viewFilters().some(x => x.c === f.c && x.op === f.op && JSON.stringify(x.v) === JSON.stringify(f.v)),
    /** cards or table, as the person left it */
    layout: (): "cards" | "table" => (spec.layouts ? (picked ?? readLayout(spec.id) ?? spec.layouts) : "table"),
    setLayout(to: "cards" | "table") {
      picked = to;
      writeLayout(spec.id, to);
      spec.redraw();
    },
    look,
    cols,
    lay,
    write: changes.write,
    undo: changes.undo,
    redo: changes.redo,
    step: changes.step,
    changed: () => viewKey(snap()) !== viewKey(viewOf(S.view).st),
    /** a column shown goes to this place among the shown ones */
    place(id: string, at: number) {
      lay(() => {
        const ids = shownIds(),
          from = ids.indexOf(id);
        if (from >= 0) ids.splice(from, 1);
        const to = Math.max(0, Math.min(ids.length, at));
        ids.splice(to, 0, id);
        if (from >= 0 && from < S.pin && to >= S.pin) S.pin--;
        else if ((from < 0 || from >= S.pin) && to < S.pin) S.pin++;
        S.hide.delete(id);
        reorder(ids);
      });
    },
    hideColumn(id: string) {
      lay(() => {
        if (shownIds().indexOf(id) < S.pin) S.pin--;
        S.hide.add(id);
      });
    },
    width: (id: string, w: number) => lay(() => (S.wd = { ...S.wd, [id]: Math.round(w) })),
    pinTo: (n: number) => lay(() => (S.pin = n)),
    rename: (id: string, name: string) =>
      lay(() => {
        if (name.trim()) S.lab = { ...S.lab, [id]: name.trim() };
        else delete S.lab[id];
      }),
    total: (id: string, kind: string) =>
      lay(() => {
        if (kind) S.calc = { ...S.calc, [id]: kind };
        else delete S.calc[id];
      }),
    density: (den: number) => lay(() => (S.den = den)),
    groupTurn: () => lay(() => (S.gd = -S.gd)),
    /** the lines in an order of the person's own: the sorts go */
    ownOrder: (ids: Id[]) =>
      lay(() => {
        S.sort = [];
        S.ord = ids.map(String);
      }),
    backToStart() {
      lay(() => {
        delete S.vs[S.view];
        arrange(viewOf(S.view).st);
        S.order = [...(viewOf(S.view).st.order ?? [])];
        S.wd = {};
        S.pin = 0;
        S.lab = {};
        S.den = 0;
      });
    },
    copyView(name: string) {
      let k = S.saved.length + 1;
      while (S.saved.some(v => v.id === `v${k}`)) k++;
      S.saved.push({ id: `v${k}`, name, ic: "bookmark", mine: true, st: snap() });
      S.view = `v${k}`;
      done();
      return `v${k}`;
    },
    renameView(id: string, name: string) {
      const v = S.saved.find(x => x.id === id);
      if (v?.mine && name.trim()) v.name = name.trim();
      done();
    },
    /** the order of the tabs */
    orderViews(ids: string[]) {
      S.tabs = ids;
      done();
    },
    /** a view as it starts */
    resetView(id: string) {
      delete S.vs[id];
      change(() => apply(viewOf(id)));
    },
    /** the views with how many lines each holds (null: not known yet). An empty one is offered in the Filter menu instead
       of as a tab, but for the first view and the one that is open. */
    views: (C: Col<R>[], all: R[]) =>
      [...S.saved]
        .sort((a, b) => (S.tabs.indexOf(a.id) + 1 || 99) - (S.tabs.indexOf(b.id) + 1 || 99))
        .map((v, i) => {
          const n = countOf(v, C, all);
          return {
            id: v.id,
            name: v.name,
            n,
            menu: !!v.menu && v.id !== S.view,
            away: !spec.steps && n === 0 && i > 0 && v.id !== S.view
          };
        }),
    quick,
    suggest,
    setFilter,
    edit,
    sheet,
    persist,
    restore,
    ask,
    opsOf,
    /** the columns the lines can be grouped by: any that says so, and of a server list those its server names */
    groupable: (C: Col<R>[]) => {
      if (!remote) return C.filter(c => c.group);
      const can = remote.grouped?.() ?? [];
      return C.filter(c => can.includes(c.id));
    },
    /** the columns a filter or a sort can go by */
    filterable: (C: Col<R>[]) => C.filter(c => c.t && (!remote || remote.filter.includes(c.id))),
    sortable: (C: Col<R>[]) => C.filter(c => (remote ? remote.sort.includes(c.id) : c.t && c.t !== "list")),
    /** the values of a column a filter can pick, from the lines or from the server */
    async values(c: Col<R>, word = "") {
      if (remote) return remote.values(c.id, word, { q: S.q, f: S.f, sort: S.sort, view: S.view });
      const { all } = look();
      return holding(c, all, word);
    },
    find: (q: string) => change(() => (S.q = q)),
    pick: (id: string, values: string[]) =>
      change(() => {
        S.f = S.f.filter(f => !(f.c === id && f.op === "in"));
        if (values.length) S.f.push({ c: id, op: "in", v: values });
      }),
    addFilter(id?: string) {
      const c = colOf(spec.cols(), id ?? spec.edits ?? remote?.filter[0] ?? "name");
      if (!c) return;
      S.f.push({ c: c.id, op: "", v: "" });
      setFilter(S.f.length - 1, { c: c.id });
    },
    take: (s: { c: string; op: string; v: string }) =>
      change(() => {
        S.f.push({ c: s.c, op: s.op, v: s.op === "in" ? [s.v] : s.v });
        S.q = "";
      }),
    dropFilter: (i: number) => change(() => S.f.splice(i, 1)),
    /** filters a phrase was read into, and the words that are left */
    tags: (found: TFilter[], rest: string) =>
      change(() => {
        S.f = [...S.f.filter(f => !found.some(n => n.c === f.c)), ...clone(found)];
        S.q = rest;
      }),
    setTag: (i: number, f: TFilter) => change(() => S.f.splice(i, 1, f)),
    /** with cells: a tag on this column, made when there is none, with its values open */
    filterOn(id: string) {
      const c = cols().find(x => x.id === id);
      if (!c) return;
      if (!S.f.some(f => f.c === id)) {
        const op = remote ? opsOf(c.t)[0][0] : c.t === "num" ? "gte" : c.t === "text" && !c.options ? "has" : "in";
        S.f.push({ c: id, op, v: op === "in" ? [] : "" });
      }
      S.menu = `tag:${id}`;
      done();
    },
    clear: () =>
      change(() => {
        S.q = "";
        S.f = clone(viewFilters());
      }),
    sort: (sort: TSort[]) => change(() => (S.sort = sort.slice(0, most))),
    most,
    /** the header of a column: high numbers first, then the other way round */
    sortBy(id: string, more: boolean) {
      const c = colOf(spec.cols(), id),
        i = S.sort.findIndex(s => s.k === id),
        next = { k: id, d: i < 0 ? (c?.t === "num" ? -1 : 1) : -S.sort[i].d };
      change(() => {
        if (!more) S.sort = [S.sort.length === 1 || i < 0 ? next : { k: id, d: c?.t === "num" ? -1 : 1 }];
        else if (i >= 0) S.sort.splice(i, 1, next);
        else if (S.sort.length < most) S.sort.push(next);
      });
    },
    group: (id: string | null) =>
      change(() => {
        S.group = id;
        S.coll = new Set();
      }),
    fold: (k: string) =>
      change(() => {
        if (!S.coll.delete(k)) S.coll.add(k);
      }),
    foldAll: (all: boolean) => change(() => (S.coll = new Set(all ? look().groups.keys() : []))),
    show: (id: string, on: boolean) =>
      change(() => {
        if (on) S.hide.delete(id);
        else S.hide.add(id);
      }),
    showAll: () => change(() => (S.hide = new Set())),
    /** a column goes to the place of another one of its category */
    move(id: string, to: string) {
      const C = cols(),
        a = C.find(c => c.id === id),
        b = C.find(c => c.id === to);
      if (!a || !b || a === b || a.g !== b.g) return;
      const ids = C.map(c => c.id),
        at = ids.indexOf(to);
      ids.splice(ids.indexOf(id), 1);
      ids.splice(at, 0, id);
      S.order = ids;
      done();
    },
    resize(widths: { [colId: string]: number }) {
      Object.assign(S.wd, widths);
      done();
    },
    resetColumns() {
      S.wd = {};
      S.order = [];
      done();
    },
    tick(ids: Id[], on: boolean) {
      for (const id of ids)
        if (on) S.tick.add(id);
        else S.tick.delete(id);
      spec.redraw();
    },
    tickShown() {
      S.tick = new Set(look().rows.map(spec.key));
      spec.redraw();
    },
    untick() {
      S.tick = new Set();
      spec.redraw();
    },
    remove() {
      const n = S.tick.size;
      spec.remove?.([...S.tick]);
      S.tick = new Set();
      S.menu = null;
      done();
      return n;
    },
    view: (id: string) => change(() => apply(viewOf(id))),
    saveView(name: string) {
      let k = S.saved.length + 1;
      while (S.saved.some(v => v.id === `v${k}`)) k++;
      S.saved.push({ id: `v${k}`, name, ic: "bookmark", mine: true, st: snap() });
      S.view = `v${k}`;
      S.menu = null;
      done();
    },
    deleteView: (id: string) =>
      change(() => {
        S.saved = S.saved.filter(v => v.id !== id || !v.mine);
        apply(S.saved[0]);
      }),
    menu(id: string | null) {
      if (S.menu === id) return;
      S.menu = id;
      spec.redraw();
    },
    more() {
      if (S.limit >= shown.length) return remote?.more();
      S.limit += BATCH;
      spec.redraw();
    },
    /** back to the first view (and, outside the sample, to what the person left), with these changes */
    set(p: Partial<Pick<State, "q" | "f" | "sort" | "group" | "coll" | "tick" | "menu" | "saved" | "view">> = {}) {
      S.saved = [...clone<TSaved[]>(spec.views), ...(p.saved ?? [])];
      apply(viewOf(p.view ?? spec.views[0].id));
      S.q = "";
      S.tick = new Set();
      S.menu = null;
      S.foc = null;
      S.wd = {};
      S.order = [];
      const { saved: _saved, view: _view, ...rest } = p;
      Object.assign(S, rest);
      if (p.saved?.length) S.view = p.saved[p.saved.length - 1].id;
      if (!Object.keys(p).length) restore();
      ask();
    },
    /** the keys of the table; true when the key was one of them */
    key(k: string, e: Pick<KeyboardEvent, "preventDefault">): boolean {
      const ids = shown.map(spec.key),
        i = S.foc == null ? -1 : ids.indexOf(S.foc),
        to = { j: i + 1, ArrowDown: i + 1, k: i - 1, ArrowUp: i - 1 }[k];
      if (to != null) {
        e.preventDefault();
        if (!ids.length) return true;
        const at = Math.min(ids.length - 1, Math.max(0, to));
        S.foc = ids[at];
        S.limit = Math.max(S.limit, at + 10);
        spec.redraw();
        return true;
      }
      if (k === "x" && S.foc != null) {
        if (!S.tick.delete(S.foc)) S.tick.add(S.foc);
        spec.redraw();
        return true;
      }
      if (k === "Enter" && S.foc != null) {
        spec.open(S.foc);
        return true;
      }
      const menu = { f: "filter", e: "export" }[k];
      if (!menu) return false;
      e.preventDefault();
      S.menu = menu;
      spec.redraw();
      return true;
    },
    /** Escape: first the open menu, then the ticks, then the line in focus */
    esc(): boolean {
      if (S.menu) S.menu = null;
      else if (S.tick.size) S.tick = new Set();
      else if (S.foc != null) S.foc = null;
      else return false;
      spec.redraw();
      return true;
    }
  };
}
export type Model<R> = ReturnType<typeof tableModel<R>>;
