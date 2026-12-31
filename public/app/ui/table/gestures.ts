/* What the hand and the keys do on a table with cells: select, edit, copy, paste, fill, undo; carry a column, an edge, a
   line, the boxes; the right click. It reads the drawn table and changes the model, which draws again. */

import type { FileValue } from "../fields/store.ts";
import type { Lines } from "./body.tsx";
import { carries } from "./carries.ts";
import { dragged } from "./carry.ts";
import { copyText, emptyEdits, fillEdits, optionsOfCol, pasteEdits } from "./change.ts";
import type { Editing } from "./editor.tsx";
import { isMany, numberOf, sayNumber } from "./kinds.ts";
import { hold, isHeld } from "./letters.ts";
import type { Open } from "./menus.tsx";
import type { Col, Id, Model } from "./model.ts";
import type { TCell } from "./rules.ts";

export type Live<R> = {
  T: Model<R>;
  cols: Col<R>[];
  /** the ids of the lines drawn, in order */
  ids: Id[];
  /** the lines of the view, drawn or not */
  all: R[];
  /** how many lines the list holds */
  found: number;
  box(): HTMLDivElement | null;
  lines(): Lines | null;
  count(): HTMLElement | null;
  menu(m: Open | null): void;
  edit(e: Editing | null): void;
  say(words: string): void;
  /** says something with nothing to take back */
  tell(words: string): void;
};
export type Pos = { r: Id; k: string };
/** the block chosen */
export type Range<R> = { ids: Id[]; keys: string[]; cols: Col<R>[]; y: number; x: number; n: number };
export type Grip<R> = ReturnType<typeof gestures<R>>;

const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement &&
  (t.matches("input,textarea,select,[contenteditable=true]") || !!t.closest(".mt-edit,.ms-pop"));
const up = (t: EventTarget | null, sel: string) => (t instanceof Element ? t.closest<HTMLElement>(sel) : null);

export function gestures<R>(first: Live<R>) {
  const live = first,
    at: { a: Pos | null; c: Pos | null } = { a: null, c: null },
    leave: { current: null | (() => boolean) } = { current: null };
  let editing: { ids: Id[]; col: string } | null = null;

  /* the lines of the view by their ids, made once for each list */
  let index: { of: R[]; by: Map<Id, R> } | null = null;
  const byId = () => {
    if (index?.of !== live.all) index = { of: live.all, by: new Map(live.all.map(r => [live.T.spec.key(r), r])) };
    return index.by;
  };
  let names: { of: Id[]; by: Map<string, Id> } | null = null;
  const colsNow = () => live.cols,
    col = (id: string) => colsNow().find(c => c.id === id),
    rowOf = (id: Id) => byId().get(id),
    rowsOf = (ids: Id[]) => ids.flatMap(id => rowOf(id) ?? []);
  const lineEl = (id: Id) => live.box()?.querySelector<HTMLElement>(`tr[data-t-row="${CSS.escape(String(id))}"]`),
    cellEl = (p: Pos) => lineEl(p.r)?.querySelector<HTMLElement>(`[data-mt-cell="${CSS.escape(p.k)}"]`);
  const idOf = (el: Element | null) => {
    const s = el?.closest("tr[data-t-row]")?.getAttribute("data-t-row");
    if (names?.of !== live.ids) names = { of: live.ids, by: new Map(live.ids.map(id => [String(id), id])) };
    return s === null || s === undefined ? undefined : names.by.get(s);
  };
  const posOf = (el: Element | null): Pos | null => {
    const td = el?.closest("[data-mt-cell]"),
      r = idOf(el);
    return td && r !== undefined ? { r, k: td.getAttribute("data-mt-cell") ?? "" } : null;
  };

  /** the block chosen: its lines and columns */
  function range(): Range<R> | null {
    const c = at.c;
    if (!c) return null;
    const a = at.a ?? c,
      K = colsNow().map(x => x.id),
      y = [live.ids.indexOf(a.r), live.ids.indexOf(c.r)].sort((p, q) => p - q),
      x = [K.indexOf(a.k), K.indexOf(c.k)].sort((p, q) => p - q);
    if (y[0] < 0 || x[0] < 0) return null;
    const ids = live.ids.slice(y[0], y[1] + 1),
      keys = K.slice(x[0], x[1] + 1);
    return { ids, keys, cols: keys.flatMap(k => col(k) ?? []), y: y[0], x: x[0], n: ids.length * keys.length };
  }

  /* ---------- one stop of Tab for the heads, one for the cells ---------- */
  let headAt = "name";
  const headId = (h: HTMLElement) => h.dataset.tSort ?? h.dataset.mtNosort ?? "+";
  const heads = (el: HTMLElement) => [
    ...el.querySelectorAll<HTMLElement>("thead .mt-hb"),
    ...(el.parentElement?.querySelectorAll<HTMLElement>("[data-mt-add-col]") ?? [])
  ];
  /** everything inside is reached by the arrows or the hand: of it all, one head alone takes a Tab */
  function stops(el: HTMLElement) {
    const all = heads(el),
      mine = all.find(h => h.dataset.tSort === headAt) ?? all[0];
    for (const x of el.parentElement?.querySelectorAll<HTMLElement>(
      "thead :is(a,button,input), tbody :is(a,button,input), tfoot button, [data-mt-add-col]"
    ) ?? []) {
      const want = x === mine ? 0 : -1;
      if (x.tabIndex !== want) x.tabIndex = want;
    }
  }
  /** the keys on a head: left and right go along, Enter opens its menu, Alt with them widens; true when taken */
  function headKey(e: KeyboardEvent, el: HTMLElement, head: HTMLElement) {
    const all = heads(el),
      i = all.indexOf(head),
      way = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0,
      id = head.dataset.tSort ?? head.dataset.mtNosort;
    if (way && e.altKey) {
      const th = head.closest("th");
      if (id && th) live.T.width(id, Math.max(col(id)?.min ?? 64, Math.min(560, th.offsetWidth + way * 16)));
    } else if (way) {
      const next = all[Math.max(0, Math.min(all.length - 1, i + way))];
      headAt = headId(next);
      stops(el);
      next.focus();
    } else if (e.key === "Enter" && id) live.menu({ m: "column", col: id, by: head });
    else return false;
    e.preventDefault();
    e.stopImmediatePropagation();
    return true;
  }

  /* ---------- painting the choice, without a drawing ---------- */
  function paint() {
    const el = live.box();
    if (!el) return;
    stops(el);
    for (const d of el.querySelectorAll("[data-sel],[data-act],[data-hl]")) {
      d.removeAttribute("data-sel");
      d.removeAttribute("data-act");
      d.removeAttribute("data-hl");
    }
    el.querySelector(".mt-fill")?.remove();
    const R = range(),
      total = live.found,
      out = live.count();
    let words = `${live.T.many(total)}`;
    if (R && R.n > 1) {
      const c = R.keys.length === 1 ? R.cols[0] : undefined,
        nums = c && c.t === "num" ? rowsOf(R.ids).flatMap(r => numberOf(String(c.v(r) ?? "")) ?? []) : [];
      words = `${R.n} cells${nums.length ? `, average ${sayNumber(Math.round(nums.reduce((a, b) => a + b, 0) / nums.length))}` : ""}`;
    } else if (live.T.spec.remote && total > live.all.length)
      words = `${live.all.length} of ${live.T.many(total)} read`;
    if (out && out.textContent !== words) out.textContent = words;
    if (!R || !at.c) return;
    /* over the drawn lines: a choice of a thousand costs what is in sight */
    const chosen = new Set(R.ids.map(String));
    for (const tr of el.querySelectorAll<HTMLElement>("tbody tr[data-mt-line]"))
      if (chosen.has(tr.dataset.tRow ?? ""))
        for (const td of tr.querySelectorAll<HTMLElement>("[data-mt-cell]"))
          if (R.keys.includes(td.dataset.mtCell ?? "")) td.setAttribute("data-sel", "");
    for (const k of R.keys) el.querySelector(`[data-mt-head="${CSS.escape(k)}"]`)?.setAttribute("data-hl", "");
    cellEl(at.c)?.setAttribute("data-act", "");
    if (R.cols.every(c => c.set) && innerWidth > 760) {
      const last = cellEl({ r: R.ids[R.ids.length - 1], k: R.keys[R.keys.length - 1] });
      if (last) {
        const h = document.createElement("i");
        h.className = "mt-fill";
        h.dataset.mtFill = "";
        h.title = "Pull down to fill";
        last.append(h);
      }
    }
  }
  /** the chosen cell stays in sight, under no head, total or frozen column */
  function see() {
    const el = live.box(),
      p = at.c;
    if (!el || !p) return;
    let d = cellEl(p);
    /* its line is not drawn: the table goes there first */
    if (!d) {
      const to = live.lines()?.place(p.r);
      if (!to) return;
      el.scrollTop = to.top - el.clientHeight / 2;
      live.lines()?.refresh();
      paint();
      d = cellEl(p);
    }
    if (!d) return;
    const a = d.getBoundingClientRect(),
      b = el.getBoundingClientRect(),
      head = el.querySelector("thead")?.offsetHeight ?? 34,
      foot = el.querySelector("tfoot")?.offsetHeight ?? 30,
      pinned = [...el.querySelectorAll<HTMLElement>("thead th")]
        .slice(0, live.T.state.pin + 1)
        .reduce((w, h) => w + h.offsetWidth, 0);
    if (a.top < b.top + head) el.scrollTop -= b.top + head - a.top;
    else if (a.bottom > b.bottom - foot) el.scrollTop += a.bottom - b.bottom + foot;
    if (colsNow().findIndex(c => c.id === at.c?.k) < live.T.state.pin) return;
    if (a.left < b.left + pinned) el.scrollLeft -= b.left + pinned - a.left;
    else if (a.right > b.right - 8) el.scrollLeft += a.right - b.right + 52;
  }
  function select(p: Pos, extend = false) {
    at.a = extend && at.c ? (at.a ?? at.c) : null;
    at.c = p;
    paint();
    see();
  }
  function off() {
    if (!at.c) return;
    at.a = at.c = null;
    paint();
  }
  const focus = () => live.box()?.querySelector<HTMLElement>("tbody")?.focus({ preventScroll: true });
  function move(dx: number, dy: number, extend = false, far = false) {
    if (!at.c) return;
    const K = colsNow().map(c => c.id),
      i = live.ids.indexOf(at.c.r),
      j = K.indexOf(at.c.k),
      in_ = (v: number, n: number) => Math.max(0, Math.min(n - 1, v));
    select(
      {
        r: live.ids[in_(far && dy ? dy * 1e6 : i + dy, live.ids.length)],
        k: K[in_(far && dx ? dx * 1e6 : j + dx, K.length)]
      },
      extend
    );
  }

  /* ---------- writing ---------- */
  function wrote(n: number, what: string, skipped = 0) {
    const tail = skipped ? `, ${skipped} skipped: the value does not fit` : "";
    if (n > 1 || (skipped && n)) live.say(`${n} ${n === 1 ? "cell" : "cells"} ${what}${tail}`);
    else if (skipped) live.say(`Nothing ${what}. The value does not fit the column`);
  }
  function why(id: Id, k: string) {
    const by = cellEl({ r: id, k });
    if (by) live.menu({ m: "why", row: id, col: k, by });
  }
  /** the file of one line, for the editor of a column of files */
  function fileOf(column: Col<R>, id: Id) {
    const row = rowOf(id),
      f = column.file;
    if (!f || row === undefined) return {};
    return {
      file: {
        held: f.held(row),
        put(v: FileValue | null) {
          const was = f.held(row),
            turn = (to: FileValue | null) => () => {
              f.put(row, to);
              live.T.spec.redraw();
            };
          turn(v)();
          live.T.step({ undo: turn(was), redo: turn(v) });
        }
      }
    };
  }
  /** opens the editor on the chosen cell; `seed` is the key that started the typing */
  function open(seed?: string) {
    const R = range(),
      c = at.c;
    if (!R || !c) return;
    const column = col(c.k);
    if (!column) return;
    if (!column.set || !column.kind) {
      if (seed === undefined) return why(c.r, c.k);
      hold();
      const row = rowOf(c.r),
        from = typeof column.from === "function" ? (row === undefined ? "" : column.from(row)) : column.from;
      return live.tell(from || "This value cannot be changed here");
    }
    const ids = R.keys.length === 1 ? [c.r, ...R.ids.filter(i => i !== c.r)] : [c.r],
      values = rowsOf(ids).map(column.v),
      value: TCell = isMany(column.kind)
        ? [values[0]]
            .flat()
            .map(String)
            .filter(x => values.every(v => [v].flat().map(String).includes(x)))
        : values[0];
    if (column.kind === "chk")
      return wrote(live.T.write(ids.map(id => ({ id, col: column.id, value: values[0] ? "" : "yes" }))), "changed");
    /* stars are set where they stand: by a digit typed on the cell, else by a press on one */
    if (column.kind === "rate") {
      if (seed !== undefined && /^[0-5]$/.test(seed))
        wrote(live.T.write(ids.map(id => ({ id, col: column.id, value: Number(seed) || null }))), "changed");
      return;
    }
    const td = cellEl(c);
    if (!td) return;
    editing = { ids, col: column.id };
    live.edit({
      col: column.id,
      label: column.l,
      kind: column.kind,
      free: !!column.free,
      options: optionsOfCol(column),
      lines: ids.length,
      value,
      ...(seed !== undefined ? { seed } : {}),
      at: td.getBoundingClientRect(),
      ...fileOf(column, c.r)
    });
  }
  const editor = {
    leave,
    set(value: TCell) {
      const e = editing;
      if (e) wrote(live.T.write(e.ids.map(id => ({ id, col: e.col, value }))), "changed");
      /* the next drawing of the editor shows the new value */
    },
    toggle(label: string, on: boolean) {
      const e = editing,
        c = e && col(e.col);
      if (!e || !c) return;
      const next = (r: R) => {
        const held = [c.v(r)].flat().filter(Boolean).map(String);
        return on ? [...new Set([...held, label])] : held.filter(x => x !== label);
      };
      wrote(live.T.write(e.ids.flatMap(id => rowsOf([id]).map(r => ({ id, col: e.col, value: next(r) })))), "changed");
      const values = rowsOf(e.ids).map(r => [c.v(r)].flat().map(String));
      live.edit({
        col: c.id,
        label: c.l,
        kind: c.kind ?? "many",
        free: !!c.free,
        options: optionsOfCol(c),
        lines: e.ids.length,
        value: (values[0] ?? []).filter(x => values.every(v => v.includes(x))),
        seed: "",
        at: cellEl({ r: e.ids[0], k: e.col })?.getBoundingClientRect() ?? new DOMRect()
      });
    },
    close(way?: "down" | "up" | "left" | "right") {
      editing = null;
      leave.current = null;
      live.edit(null);
      focus();
      if (way) {
        at.a = null;
        move(way === "left" ? -1 : way === "right" ? 1 : 0, way === "up" ? -1 : way === "down" ? 1 : 0);
      }
    },
    check: (text: string) => (editing ? (col(editing.col)?.check?.(text) ?? "") : "")
  };

  /* ---------- copy, paste, fill, empty ---------- */
  function copy() {
    const R = range();
    if (!R) return "";
    const tds = R.ids.flatMap(id => R.keys.flatMap(k => cellEl({ r: id, k }) ?? []));
    for (const d of tds) d.setAttribute("data-copied", "");
    setTimeout(() => {
      for (const d of tds) d.removeAttribute("data-copied");
    }, 500);
    return copyText(rowsOf(R.ids), R.cols);
  }
  function paste(text: string) {
    const R = range();
    if (!R) return;
    const P = pasteEdits({
        text,
        rows: rowsOf(live.ids),
        cols: colsNow(),
        id: live.T.spec.key,
        at: { row: R.y, col: R.x, rows: R.ids.length, cols: R.keys.length }
      }),
      K = colsNow().map(c => c.id);
    at.a = { r: live.ids[R.y], k: K[R.x] };
    at.c = { r: live.ids[R.y + Math.max(0, P.rows - 1)], k: K[R.x + Math.max(0, P.cols - 1)] };
    wrote(live.T.write(P.edits), "pasted", P.skipped);
    paint();
  }
  function clear() {
    const R = range();
    if (!R) return;
    const edits = emptyEdits(rowsOf(R.ids), R.cols, live.T.spec.key);
    if (!edits.length) return live.say("These cells cannot be emptied");
    wrote(live.T.write(edits), "emptied");
  }
  function fill(from: Id[], to: Id[], cols: Col<R>[]) {
    const F = fillEdits(rowsOf(from), rowsOf(to), cols, live.T.spec.key);
    wrote(live.T.write(F.edits), "filled", F.skipped);
  }

  const { fit, carryEdge, carryColumn, carryLine, carryCells, carryFill, carryTicks } = carries<R>({
    live,
    at,
    colsNow,
    col,
    rowsOf,
    idOf,
    lineEl,
    cellEl,
    range,
    paint,
    off,
    open,
    fill
  });

  /* ---------- presses ---------- */
  function down(e: PointerEvent) {
    if (e.button || !(e.target instanceof Element)) return;
    const edge = up(e.target, "[data-mt-resize]");
    if (edge) return carryEdge(e, edge.dataset.mtResize ?? "");
    if (up(e.target, "[data-mt-fill]")) return carryFill(e);
    if (up(e.target, "[data-mt-menu],[data-mt-all]") || innerWidth <= 760) return;
    const head = up(e.target, "th[data-mt-head]");
    if (head) return head.dataset.mtHead === "name" ? undefined : carryColumn(e, head.dataset.mtHead ?? "");
    const line = idOf(e.target);
    if (line === undefined) return;
    if (up(e.target, "[data-mt-tick]")) return carryTicks(e, line);
    if (up(e.target, "td.mt-nm")) return live.T.spec.remote ? undefined : carryLine(e, line);
    const p = posOf(e.target);
    if (!p || up(e.target, "a,button,[data-mt-box],[data-mt-star]")) return;
    e.preventDefault();
    const again = !e.shiftKey && !at.a && at.c?.r === p.r && at.c.k === p.k;
    focus();
    if (!again) select(p, e.shiftKey);
    carryCells(e, p, again);
  }
  /** the controls of the head, the foot, the groups and the boxes; true when the press was one of them */
  function pressed(e: MouseEvent, line: Id | undefined): boolean {
    const T = live.T,
      S = T.state,
      t = e.target;
    const on: { [hook: string]: (el: HTMLElement) => void } = {
      "t-sort": el => T.sortBy(el.dataset.tSort ?? "", e.shiftKey),
      /* a head that cannot sort opens its menu */
      "mt-nosort": el => live.menu({ m: "column", col: el.dataset.mtNosort ?? "", by: el }),
      "mt-menu": el => live.menu({ m: "column", col: el.dataset.mtMenu ?? "", by: el }),
      "mt-total": el => live.menu({ m: "total", col: el.dataset.mtTotal ?? "", by: el }),
      "mt-all": () => (S.tick.size && live.ids.every(i => S.tick.has(i)) ? T.untick() : T.tickShown()),
      "mt-fold": el => {
        off();
        T.fold(el.dataset.mtFold ?? "");
      },
      "mt-gsel": el => {
        const ids = (T.look().groups.get(el.dataset.mtGsel ?? "") ?? []).map(T.spec.key);
        T.tick(ids, !ids.every(i => S.tick.has(i)));
      },
      "mt-tick": () => {
        if (line !== undefined) T.tick([line], !S.tick.has(line));
      }
    };
    for (const [hook, run] of Object.entries(on)) {
      const el = up(t, `[data-${hook}]`);
      if (el) {
        run(el);
        return true;
      }
    }
    return false;
  }
  function click(e: MouseEvent) {
    const T = live.T;
    if (dragged.just) {
      e.stopPropagation();
      e.preventDefault();
      return;
    }
    const t = e.target,
      hit = (name: string) => up(t, `[data-${name}]`),
      line = idOf(t instanceof Element ? t : null);
    if (pressed(e, line)) return;
    if (hit("mt-open") && line !== undefined) return T.spec.open(line);
    const copying = hit("mt-copy");
    if (copying) {
      navigator.clipboard
        ?.writeText(copying.dataset.mtCopy ?? "")
        .catch(() => live.say("The browser refused the copy"));
      return;
    }
    /* by finger the whole name cell opens the line, not the words of the name alone */
    const named = up(t, "td.mt-nm");
    if (named && line !== undefined && !up(t, "button,a,input") && matchMedia("(pointer: coarse)").matches)
      return T.spec.open(line);
    const p = posOf(t instanceof Element ? t : null);
    if (!p) return;
    const c = col(p.k),
      star = hit("mt-star");
    if (c?.set && star) {
      const row = rowOf(p.r),
        n = Number(star.dataset.mtStar),
        R = range(),
        ids = R?.keys.includes(p.k) && R.ids.includes(p.r) && R.ids.length > 1 ? R.ids : [p.r];
      if (row === undefined) return;
      /* a press on the rating already held takes it away */
      return wrote(T.write(ids.map(id => ({ id, col: p.k, value: Number(c.v(row)) === n ? null : n }))), "changed");
    }
    if (c?.set && hit("mt-box")) {
      const row = rowOf(p.r);
      if (row === undefined) return;
      const value: TCell = c.v(row) ? "" : "yes",
        R = range(),
        ids = R?.keys.includes(p.k) && R.ids.includes(p.r) && R.ids.length > 1 ? R.ids : [p.r];
      return wrote(T.write(ids.map(id => ({ id, col: p.k, value }))), "changed");
    }
    /* on a phone a press on a cell opens the line, and everywhere on a column that says so */
    if (!hit("mt-box") && !e.shiftKey && (innerWidth <= 760 || c?.opens)) T.spec.open(p.r);
  }
  function double(e: MouseEvent) {
    const edge = up(e.target, "[data-mt-resize]");
    if (edge) live.T.width(edge.dataset.mtResize ?? "", fit(edge.dataset.mtResize ?? ""));
  }
  function right(e: MouseEvent) {
    const head = up(e.target, "th[data-mt-head]"),
      line = idOf(e.target instanceof Element ? e.target : null);
    if (!head && line === undefined) return;
    e.preventDefault();
    const by = document.createElement("i");
    by.className = "mt-point";
    by.style.left = `${e.clientX}px`;
    by.style.top = `${e.clientY - 4}px`;
    live.box()?.parentElement?.append(by);
    setTimeout(() => {
      const seen = new MutationObserver(() => {
        if (!document.querySelector(".mt-pop")) {
          by.remove();
          seen.disconnect();
        }
      });
      seen.observe(document.body, { childList: true, subtree: true });
    }, 50);
    if (head) return live.menu({ m: "column", col: head.dataset.mtHead ?? "", by });
    if (line === undefined) return;
    const p = posOf(e.target instanceof Element ? e.target : null);
    if (p) {
      const R = range();
      if (!R?.ids.includes(p.r) || !R.keys.includes(p.k)) select(p);
    } else off();
    live.menu({ m: "context", row: line, col: p?.k ?? "", by });
  }

  /** a cell that is cut says all its words in its tip */
  function over(e: PointerEvent) {
    const td = up(e.target, "tbody td");
    /* a word that is explained has its card: no tip over it */
    if (!td || td.dataset.mtTip !== undefined || up(e.target, "[data-say]")) return;
    const cut = [td, ...td.querySelectorAll<HTMLElement>("span,small,b,a")].some(
      x => x.scrollWidth > x.clientWidth + 1
    );
    if (!cut) return;
    td.dataset.mtTip = "";
    td.title = td.innerText.replace(/\s*\n\s*/g, ", ");
    td.addEventListener(
      "pointerleave",
      () => {
        td.removeAttribute("title");
        delete td.dataset.mtTip;
      },
      { once: true }
    );
  }

  /* ---------- keys ---------- */
  function key(e: KeyboardEvent) {
    const el = live.box(),
      t = e.target;
    if (!el?.isConnected || e.defaultPrevented || typing(t)) return;
    if (t !== document.body && !(t instanceof Node && el.parentElement?.contains(t))) return;
    const T = live.T,
      mod = e.metaKey || e.ctrlKey,
      low = e.key.toLowerCase(),
      take = () => {
        e.preventDefault();
        e.stopImmediatePropagation();
      };
    if (mod && low === "z") {
      take();
      if (!(e.shiftKey ? T.redo() : T.undo())) live.say(e.shiftKey ? "Nothing to do again" : "Nothing to undo");
      return;
    }
    const head = up(t, ".mt-hb,[data-mt-add-col]");
    if (head) {
      if (headKey(e, el, head)) return;
      /* Space and Enter are the button's own, Tab leaves the heads */
      if (e.key === " " || e.key === "Enter" || e.key === "Tab") return;
    }
    const arrows: { [k: string]: [number, number] } = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1]
    };
    const way = arrows[e.key];
    if (!at.c) {
      if (way && !head && live.ids.length && colsNow().length) {
        take();
        select({ r: live.ids[0], k: colsNow()[0].id });
      }
      return;
    }
    if (up(t, "button,a") && (e.key === "Enter" || e.key === " ")) return;
    if (way) {
      take();
      return move(way[0], way[1], e.shiftKey, mod);
    }
    /* Tab leaves the cells: they are one stop */
    /* after words that went nowhere, the rest of them is taken too: nothing opens, nothing is judged */
    if (isHeld() && e.key.length === 1 && !mod) return take();
    if (e.key === "Enter") {
      take();
      return mod ? T.spec.open(at.c.r) : open();
    }
    if (e.key === " ") {
      take();
      return col(at.c.k)?.kind === "chk" ? open() : T.spec.open(at.c.r);
    }
    if (e.key === "Escape") {
      take();
      return at.a ? select(at.c) : off();
    }
    if (e.key === "Backspace" || e.key === "Delete") {
      take();
      return clear();
    }
    const R = range();
    if (mod && low === "d") {
      take();
      if (R && R.ids.length > 1) fill([R.ids[0]], R.ids.slice(1), R.cols);
      return;
    }
    if (mod && low === "a") {
      take();
      at.a = { r: live.ids[0], k: at.c.k };
      at.c = { r: live.ids[live.ids.length - 1], k: at.c.k };
      return paint();
    }
    if (e.key.length === 1 && !mod && !e.altKey && e.key !== "/") {
      take();
      open(e.key);
    }
  }

  /** reached by the keyboard with nothing chosen: the first cell is */
  function reached(e: FocusEvent) {
    if (e.target instanceof HTMLTableSectionElement && e.target.matches(":focus-visible") && !at.c) {
      const c = colsNow()[0];
      if (c && live.ids.length) select({ r: live.ids[0], k: c.id });
    }
  }
  function listen(el: HTMLDivElement) {
    const clip = (kind: "copy" | "cut" | "paste") => (e: ClipboardEvent) => {
      if (!at.c || typing(e.target) || !el.isConnected) return;
      e.preventDefault();
      if (kind === "paste") return paste(e.clipboardData?.getData("text/plain") ?? "");
      e.clipboardData?.setData("text/plain", copy());
      if (kind === "cut") clear();
    };
    const copied = clip("copy"),
      cut = clip("cut"),
      pasted = clip("paste");
    /* a press outside the editor keeps what is typed, or stays while it is refused; a press outside the table lets go */
    const outside = (e: PointerEvent) => {
      if (!(e.target instanceof Element)) return;
      if (editing && !e.target.closest(".mt-edit")) {
        if (leave.current && !leave.current()) {
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
        editing = null;
        live.edit(null);
      }
      if (at.c && !e.target.closest(".mt-scroll,.mt-edit,.ms-pop,.mt-said,.ms-bulk,.mt-point")) off();
    };
    const scroll = () => {
      el.style.setProperty("--moved", String(Math.min(1, el.scrollLeft / 12)));
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("click", click);
    el.addEventListener("focusin", reached);
    el.addEventListener("pointerover", over);
    /* a head or a line being carried or widened opens no explanation card: the card listens on the document */
    const held = (e: PointerEvent) => {
      if (e.buttons) e.stopPropagation();
    };
    el.addEventListener("pointerover", held);
    el.addEventListener("dblclick", double);
    el.addEventListener("contextmenu", right);
    el.addEventListener("scroll", scroll, { passive: true });
    addEventListener("pointerdown", outside, true);
    addEventListener("keydown", key, true);
    document.addEventListener("copy", copied);
    document.addEventListener("cut", cut);
    document.addEventListener("paste", pasted);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("click", click);
      el.removeEventListener("focusin", reached);
      el.removeEventListener("pointerover", over);
      el.removeEventListener("pointerover", held);
      el.removeEventListener("dblclick", double);
      el.removeEventListener("contextmenu", right);
      el.removeEventListener("scroll", scroll);
      removeEventListener("pointerdown", outside, true);
      removeEventListener("keydown", key, true);
      document.removeEventListener("copy", copied);
      document.removeEventListener("cut", cut);
      document.removeEventListener("paste", pasted);
    };
  }

  /** a column that was added grows from nothing; nothing at its left moves */
  function grow(id: string) {
    const el = live.box(),
      cg = el?.querySelector<HTMLElement>(`col[data-mt-width="${CSS.escape(id)}"]`),
      table = el?.querySelector<HTMLElement>("table.mt"),
      head = el?.querySelector<HTMLElement>(`[data-mt-head="${CSS.escape(id)}"]`);
    if (!el || !cg || !table || !head) return;
    const w = head.offsetWidth,
      all = table.offsetWidth,
      x0 = el.scrollLeft,
      x1 = Math.max(x0, Math.min(all - el.clientWidth, head.offsetLeft + w + 50 - el.clientWidth)),
      rest = el.querySelector<HTMLElement>('col[data-mt-width=""]'),
      rest1 = Number.parseFloat(rest?.style.width ?? "0"),
      /* every other column keeps its width while this one grows */
      others = all - w - rest1,
      t0 = performance.now();
    const step = (now: number) => {
      if (!cg.isConnected) return;
      const q = Math.min(1, Math.max(0, now - t0) / 260),
        eased = 1 - (1 - q) ** 3;
      cg.style.width = `${w * eased}px`;
      const wide = Math.max(el.clientWidth, others + w * eased + rest1);
      table.style.width = `${q < 1 ? wide : all}px`;
      if (rest) rest.style.width = `${q < 1 ? wide - others - w * eased : rest1}px`;
      el.scrollLeft = x0 + (x1 - x0) * eased;
      if (q < 1) requestAnimationFrame(step);
    };
    step(t0);
  }

  return {
    live,
    paint,
    listen,
    editor,
    fit,
    open: grow,
    lines(row: Id) {
      const S = live.T.state;
      return rowsOf(S.tick.has(row) ? live.ids.filter(i => S.tick.has(i)) : [row]);
    },
    cell(what: "edit" | "copy" | "same") {
      if (what === "edit") return open();
      if (what === "copy") {
        navigator.clipboard?.writeText(copy()).then(
          () => live.say("Copied"),
          () => live.say("The browser refused the copy")
        );
        return;
      }
      const c = at.c && col(at.c.k),
        row = at.c && rowOf(at.c.r);
      if (!c || row === undefined || row === null) return;
      const v = [c.v(row)].flat().map(String).filter(Boolean);
      if (v.length) live.T.pick(c.id, v.slice(0, 1));
    }
  };
}
