/* A change of values, whatever its size: typed, pasted, filled, emptied, carried to a group. It is written once, saved once
   per save function, and can be taken back and done again. No page here. */
import { emptyOf, isEmpty, type Kind, type Option, read, same, say } from "./kinds.ts";
import type { TCell } from "./rules.ts";

export type Id = string | number;
export type Change<R> = { row: R; col: string; value: TCell };
/** the part of a column a change needs */
export type Writable<R> = {
  id: string;
  kind?: Kind;
  free?: boolean;
  v(r: R): TCell;
  set?(r: R, value: TCell): void;
  save?(changes: Change<R>[]): void | Promise<void>;
  options?(): (Option | string)[];
};
export type Edit = { id: Id; col: string; value: TCell };

export const optionsOfCol = <R>(c: Writable<R>): Option[] =>
  (c.options?.() ?? []).map(o => (typeof o === "string" ? { id: o, label: o } : o));

const copyOf = (v: TCell): TCell => (Array.isArray(v) ? [...v] : v);

export type Writer<R> = {
  line(id: Id): R | undefined;
  column(id: string): Writable<R> | undefined;
  /** the change is on screen */
  changed(): void;
  /** the server refused it */
  refused(why: string): void;
};

export function writer<R>(w: Writer<R>) {
  type Step = { undo(): void; redo(): void };
  const done: Step[] = [],
    undone: Step[] = [];

  /** sets and saves; false values are what the line held before */
  function put(edits: Edit[], back: Edit[]) {
    const saves = new Map<NonNullable<Writable<R>["save"]>, Change<R>[]>();
    for (const e of edits) {
      const row = w.line(e.id),
        c = w.column(e.col);
      if (row === undefined || !c?.set) continue;
      c.set(row, copyOf(e.value));
      if (!c.save) continue;
      const list = saves.get(c.save) ?? [];
      list.push({ row, col: e.col, value: e.value });
      saves.set(c.save, list);
    }
    w.changed();
    for (const [save, changes] of saves) {
      const failed = (why: unknown) => {
        for (const e of back) {
          const row = w.line(e.id);
          if (row !== undefined) w.column(e.col)?.set?.(row, copyOf(e.value));
        }
        w.changed();
        w.refused(why instanceof Error ? why.message : "The change was not saved");
      };
      try {
        save(changes)?.catch(failed);
      } catch (e) {
        failed(e);
      }
    }
  }

  /** writes the values that differ from what the lines hold; how many that were */
  function write(edits: Edit[]): number {
    const forward: Edit[] = [],
      back: Edit[] = [];
    for (const e of edits) {
      const row = w.line(e.id),
        c = w.column(e.col);
      if (row === undefined || !c?.set) continue;
      const was = c.v(row);
      if (same(was, e.value)) continue;
      forward.push({ ...e, value: copyOf(e.value) });
      back.push({ id: e.id, col: e.col, value: copyOf(was) });
    }
    if (!forward.length) return 0;
    put(forward, back);
    step({ undo: () => put(back, forward), redo: () => put(forward, back) });
    return forward.length;
  }

  /** anything else that can be taken back: a column moved, a view deleted */
  function step(s: Step) {
    done.push(s);
    undone.length = 0;
    if (done.length > 60) done.shift();
  }
  const turn = (from: Step[], to: Step[], way: "undo" | "redo") => {
    const s = from.pop();
    if (!s) return false;
    s[way]();
    to.push(s);
    return true;
  };
  return { write, step, undo: () => turn(done, undone, "undo"), redo: () => turn(undone, done, "redo") };
}

/* ---------- copy, paste, fill, empty: what to write, worked out from the lines and columns chosen ---------- */

/** the chosen cells as text a sheet takes: a tab between cells, a new line between lines */
export const copyText = <R>(rows: R[], cols: Writable<R>[]) =>
  rows.map(r => cols.map(c => say(c.kind, c.v(r)).replace(/[\t\r\n]+/g, " ")).join("\t")).join("\n");

/** pasted text laid over the cells from the first chosen one; one value, or a block that fits, is repeated over the choice */
export function pasteEdits<R>(p: {
  text: string;
  rows: R[];
  cols: Writable<R>[];
  id(r: R): Id;
  /** where the choice starts, and how many lines and columns it holds */
  at: { row: number; col: number; rows: number; cols: number };
}) {
  const block = p.text
      .replace(/\r/g, "")
      .replace(/\n$/, "")
      .split("\n")
      .map(l => l.split("\t")),
    h = block.length,
    w = block[0].length,
    high = p.at.rows % h ? h : Math.max(h, p.at.rows),
    wide = p.at.cols % w ? w : Math.max(w, p.at.cols),
    edits: Edit[] = [];
  let skipped = 0,
    rows = 0,
    cols = 0;
  for (let y = 0; y < high; y++)
    for (let x = 0; x < wide; x++) {
      const row = p.rows[p.at.row + y],
        c = p.cols[p.at.col + x];
      if (row === undefined || !c) continue;
      rows = Math.max(rows, y + 1);
      cols = Math.max(cols, x + 1);
      const text = block[y % h][x % w] ?? "",
        value = c.set && c.kind ? read(c.kind, text, optionsOfCol(c), c.free) : undefined;
      if (value === undefined) skipped++;
      else edits.push({ id: p.id(row), col: c.id, value });
    }
  return { edits, skipped, rows, cols };
}

/** the values of the lines `from` go down to the lines `to`, one after the other */
export function fillEdits<R>(from: R[], to: R[], cols: Writable<R>[], id: (r: R) => Id) {
  const edits: Edit[] = [];
  let skipped = 0;
  to.forEach((row, i) => {
    for (const c of cols) {
      if (!c.set) skipped++;
      else edits.push({ id: id(row), col: c.id, value: copyOf(c.v(from[i % from.length])) });
    }
  });
  return { edits, skipped };
}

/** the chosen cells emptied; a column that must hold a value (one choice, a team member) keeps it */
export function emptyEdits<R>(rows: R[], cols: Writable<R>[], id: (r: R) => Id) {
  const edits: Edit[] = [];
  for (const row of rows)
    for (const c of cols)
      if (c.set && c.kind && c.kind !== "per" && !isEmpty(c.v(row)))
        edits.push({ id: id(row), col: c.id, value: c.kind === "chk" ? "" : emptyOf(c.kind) });
  return edits;
}
