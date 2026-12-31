/* What the hand carries on a table with cells: a column by its head, its edge for the width, a line to a place or a group,
   cells to choose or to fill, the boxes. */
import { calm, drag, EASE, edges } from "./carry.ts";
import type { Live, Pos, Range } from "./gestures.ts";
import { isMany } from "./kinds.ts";
import type { Col, Id } from "./model.ts";
import type { TCell } from "./rules.ts";

/** what the carries reach of the table's gestures */
export type Hand<R> = {
  live: Live<R>;
  at: { a: Pos | null; c: Pos | null };
  colsNow(): Col<R>[];
  col(id: string): Col<R> | undefined;
  rowsOf(ids: Id[]): R[];
  idOf(el: Element | null): Id | undefined;
  lineEl(id: Id): HTMLElement | null | undefined;
  cellEl(p: Pos): HTMLElement | null | undefined;
  range(): Range<R> | null;
  paint(): void;
  off(): void;
  open(seed?: string): void;
  fill(from: Id[], to: Id[], cols: Col<R>[]): void;
};

export function carries<R>(h: Hand<R>) {
  const { live, at, colsNow, col, rowsOf, idOf, lineEl, cellEl, range, paint, off, open, fill } = h;
  /* ---------- a width ---------- */
  function fit(id: string) {
    const el = live.box();
    if (!el) return 150;
    const m = document.createElement("div");
    m.className = `mt mt-measure ${live.T.state.den ? "den" : ""}`;
    document.body.append(m);
    let wide = 0;
    const cells =
      id === "name"
        ? [...el.querySelectorAll("tbody td.mt-nm")]
        : [...el.querySelectorAll(`tbody [data-mt-cell="${CSS.escape(id)}"]`)];
    for (const td of cells.slice(0, 60)) {
      m.replaceChildren(...[...td.childNodes].map(n => n.cloneNode(true)));
      wide = Math.max(wide, m.scrollWidth);
    }
    const head = el.querySelector(`[data-mt-head="${CSS.escape(id)}"] .mt-hb`);
    if (head) {
      m.replaceChildren(head.cloneNode(true));
      wide = Math.max(wide, m.scrollWidth + 30);
    }
    m.remove();
    return Math.min(460, Math.max(col(id)?.min ?? 64, Math.ceil(wide) + 22));
  }
  function carryEdge(down: PointerEvent, id: string) {
    const el = live.box(),
      cg = el?.querySelector<HTMLElement>(`col[data-mt-width="${CSS.escape(id)}"]`),
      table = el?.querySelector<HTMLElement>("table.mt"),
      head = el?.querySelector<HTMLElement>(`[data-mt-head="${CSS.escape(id)}"]`);
    if (!el || !cg || !table || !head) return;
    down.preventDefault();
    const w0 = head.offsetWidth,
      all0 = table.offsetWidth,
      /* the empty room at the end takes what a narrower column gives up, so no other column moves */
      rest = el.querySelector<HTMLElement>('col[data-mt-width=""]'),
      rest0 = Number.parseFloat(rest?.style.width ?? "0"),
      widths0 = [cg.style.width, table.style.width],
      best = fit(id),
      least = col(id)?.min ?? (id === "name" ? 150 : 64),
      guide = document.createElement("div");
    let w = w0;
    guide.className = "mt-guide";
    const tip = document.createElement("b");
    guide.append(tip);
    drag(down, {
      cursor: "mt-sizing",
      from: 2,
      start() {
        guide.style.height = `${el.clientHeight}px`;
        document.body.append(guide);
      },
      move(dx) {
        const want = w0 + dx;
        w = Math.abs(want - best) < 6 ? best : Math.max(least, Math.min(560, Math.round(want)));
        cg.style.width = `${w}px`;
        table.style.width = `${Math.max(all0, all0 + w - w0)}px`;
        if (rest) rest.style.width = `${rest0 + Math.max(0, w0 - w)}px`;
        guide.style.transform = `translate(${head.getBoundingClientRect().right - 1}px,${el.getBoundingClientRect().top}px)`;
        tip.textContent = w === best ? `${w}, fits the text` : String(w);
        guide.classList.toggle("fits", w === best);
      },
      end(dropped) {
        guide.remove();
        /* back to what was drawn: the next drawing writes only what differs from that */
        [cg.style.width, table.style.width] = widths0;
        if (rest) rest.style.width = `${rest0}px`;
        if (dropped) live.T.width(id, w);
      }
    });
  }

  /* ---------- a column, carried by its head ---------- */
  function carryColumn(down: PointerEvent, id: string) {
    const el = live.box();
    if (!el) return;
    const K = colsNow().map(c => c.id),
      from = K.indexOf(id),
      heads = [...el.querySelectorAll<HTMLElement>("thead th")].slice(1, K.length + 1),
      W = heads.map(h => h.offsetWidth),
      L = heads.map(h => h.offsetLeft),
      style = document.createElement("style"),
      ghost = document.createElement("div");
    let to = from,
      out = false,
      last: PointerEvent | null = null,
      stop = () => {},
      x0 = 0;
    const shift = () => {
      style.textContent = K.map((_, i) => {
        const by =
          i === from
            ? to > from
              ? W.slice(from + 1, to + 1).reduce((a, b) => a + b, 0)
              : -W.slice(to, from).reduce((a, b) => a + b, 0)
            : i > from && i <= to
              ? -W[from]
              : i < from && i >= to
                ? W[from]
                : 0;
        const sel = `.mt tr:not(.mt-group)>:nth-child(${i + 2})`;
        return `${sel}{${by ? `transform:translateX(${by}px);` : ""}transition:transform .22s ${EASE}}${i === from ? `${sel}{background:#f0f4fd!important}${sel}>*{opacity:0}` : ""}`;
      }).join("");
    };
    const put = (e: PointerEvent) => {
      const r = el.getBoundingClientRect(),
        x = x0 + e.clientX - down.clientX;
      ghost.style.transform = `translate(${Math.max(r.left + 4, Math.min(r.right - W[from] / 2, x))}px,${out ? e.clientY - 20 : r.top}px)`;
      const mid = x - r.left + W[from] / 2 + el.scrollLeft;
      let n = from;
      K.forEach((_, i) => {
        if (i < from && mid < L[i] + W[i] / 2) n--;
        if (i > from && mid > L[i] + W[i] / 2) n++;
      });
      const gone = e.clientY < r.top - 54;
      if (gone !== out) {
        out = gone;
        ghost.classList.toggle("out", gone);
      }
      if (n !== to) {
        to = n;
        shift();
      }
    };
    drag(down, {
      start() {
        off();
        live.menu(null);
        const r = el.getBoundingClientRect(),
          head = heads[from].getBoundingClientRect();
        x0 = head.left;
        ghost.className = `mt mt-ghost ${live.T.state.den ? "den" : ""}`;
        ghost.style.width = `${W[from]}px`;
        for (const cell of [
          heads[from],
          ...el.querySelectorAll<HTMLElement>(`tbody [data-mt-cell="${CSS.escape(id)}"]`)
        ]) {
          const b = cell.getBoundingClientRect();
          if (b.bottom < r.top || b.top > r.bottom - 30) continue;
          const copy = document.createElement("div");
          copy.append(...[...cell.childNodes].map(n => n.cloneNode(true)));
          copy.style.top = `${b.top - r.top}px`;
          copy.style.height = `${b.height}px`;
          if (cell.tagName === "TH") copy.className = "h";
          ghost.append(copy);
        }
        ghost.style.height = `${Math.min(r.height, el.scrollHeight) - 32}px`;
        const note = document.createElement("p");
        note.textContent = "Let go to hide";
        ghost.append(note);
        document.body.append(ghost, style);
        shift();
        stop = edges(
          el,
          () => last,
          "x",
          () => last && put(last)
        );
      },
      move(_x, _y, e) {
        last = e;
        put(e);
      },
      end(dropped) {
        stop();
        const finish = () => {
          style.remove();
          ghost.remove();
          if (!dropped) return;
          if (out) {
            live.say(`${col(id)?.l} hidden`);
            live.T.hideColumn(id);
          } else if (to !== from) live.T.place(id, to);
        };
        if (!dropped) {
          to = from;
          shift();
        }
        if (out || calm()) return finish();
        const r = el.getBoundingClientRect(),
          x =
            r.left +
            (to > from
              ? L[from] + W.slice(from + 1, to + 1).reduce((a, b) => a + b, 0)
              : L[from] - W.slice(to, from).reduce((a, b) => a + b, 0)) -
            el.scrollLeft;
        ghost.animate([{ transform: ghost.style.transform }, { transform: `translate(${x}px,${r.top}px)` }], {
          duration: 190,
          easing: EASE,
          fill: "forwards"
        }).onfinish = finish;
      }
    });
  }

  /* ---------- a line: to a place, or to a group ---------- */
  function carryLine(down: PointerEvent, id: Id) {
    const el = live.box(),
      T = live.T;
    if (!el) return;
    const S = T.state,
      carried = S.tick.has(id) ? live.ids.filter(i => S.tick.has(i)) : [id],
      group = S.group ? (col(S.group) ?? T.cols().find(c => c.id === S.group)) : undefined,
      ghost = document.createElement("div"),
      bar = document.createElement("i");
    let to: string | [Id, boolean] | null = null,
      last: PointerEvent | null = null,
      stop = () => {};
    const note = document.createElement("em");
    const at_ = (e: PointerEvent) => {
      ghost.style.transform = `translate(${e.clientX + 12}px,${e.clientY + 10}px)`;
      const r = el.getBoundingClientRect(),
        y = Math.max(r.top + 36, Math.min(r.bottom - 34, e.clientY)),
        all = [...el.querySelectorAll<HTMLElement>("tbody tr")],
        over =
          all.find(x => {
            const b = x.getBoundingClientRect();
            return y >= b.top && y < b.bottom;
          }) ?? all[all.length - 1];
      if (!over) return;
      if (S.group) {
        const k = over.getAttribute("data-mt-group") ?? over.getAttribute("data-mt-in"),
          head = k === null ? undefined : all.find(x => x.getAttribute("data-mt-group") === k);
        to = group?.set && k !== null ? k : null;
        for (const x of all) x.removeAttribute("data-drop");
        if (to !== null) head?.setAttribute("data-drop", "");
        note.textContent = group?.set
          ? k || `No ${group.l.toLowerCase()}`
          : "This group is worked out, it cannot be changed here";
      } else {
        const line = idOf(over),
          b = over.getBoundingClientRect(),
          above = y < b.top + b.height / 2;
        if (line === undefined) return;
        to = [line, above];
        bar.style.cssText = `left:${r.left}px;width:${r.width}px;transform:translateY(${(above ? b.top : b.bottom) - 1}px)`;
      }
    };
    drag(down, {
      from: 7,
      start() {
        off();
        live.menu(null);
        ghost.className = "mt-hand";
        const name = document.createElement("b");
        name.textContent = carried.length > 1 ? T.many(carried.length) : (rowsOf([id]).map(T.spec.name.v)[0] ?? "");
        ghost.append(name, note);
        document.body.append(ghost);
        if (!S.group) {
          bar.className = "mt-bar";
          document.body.append(bar);
        }
        for (const i of carried) lineEl(i)?.setAttribute("data-up", "");
        stop = edges(
          el,
          () => last,
          "y",
          () => last && at_(last)
        );
      },
      move(_x, _y, e) {
        last = e;
        at_(e);
      },
      end(dropped) {
        stop();
        ghost.remove();
        bar.remove();
        for (const x of el.querySelectorAll("[data-up],[data-drop]")) {
          x.removeAttribute("data-up");
          x.removeAttribute("data-drop");
        }
        if (!dropped || to === null) return;
        if (typeof to === "string") {
          if (!group) return;
          const value = (r: R): TCell => {
            if (!isMany(group.kind)) return to === "" ? "" : String(to);
            const held = [group.v(r)].flat().filter(Boolean).map(String);
            return to ? [String(to), ...held.slice(1).filter(x => x !== to)] : [];
          };
          const n = T.write(rowsOf(carried).map(r => ({ id: T.spec.key(r), col: group.id, value: value(r) })));
          if (n)
            live.say(`${n === 1 ? (rowsOf(carried).map(T.spec.name.v)[0] ?? "") : T.many(n)} moved to ${to || "none"}`);
          return;
        }
        const [line, above] = to,
          /* every line of the view takes a place in the order, also those not drawn yet */
          others = live.all.map(live.T.spec.key).filter(i => !carried.includes(i)),
          where = others.indexOf(line);
        if (where < 0) return;
        others.splice(where + (above ? 0 : 1), 0, ...carried);
        if (others.join() === live.all.map(live.T.spec.key).join()) return;
        const sorted = S.sort.length > 0;
        T.ownOrder(others);
        if (sorted) live.say("This view now keeps your own order");
      }
    });
  }

  /** the cell under the hand, kept inside the table */
  function under(e: PointerEvent) {
    const el = live.box();
    if (!el) return null;
    const r = el.getBoundingClientRect(),
      hit = document.elementFromPoint(
        Math.max(r.left + 6, Math.min(r.right - 12, e.clientX)),
        Math.max(r.top + 38, Math.min(r.bottom - 36, e.clientY))
      ),
      id = idOf(hit);
    if (id === undefined) return null;
    return { r: id, k: hit?.closest("[data-mt-cell]")?.getAttribute("data-mt-cell") ?? colsNow()[0]?.id ?? "" };
  }
  function carryCells(down: PointerEvent, from: Pos, again: boolean) {
    const el = live.box();
    if (!el) return;
    let last: PointerEvent | null = null,
      stop = () => {},
      moved = false;
    const to = () => {
      const h = last && under(last);
      if (!h || !at.c || (h.r === at.c.r && h.k === at.c.k)) return;
      at.a = at.a ?? from;
      at.c = h;
      if (at.a.r === h.r && at.a.k === h.k) at.a = null;
      paint();
    };
    drag(down, {
      cursor: "mt-choosing",
      from: 6,
      start() {
        moved = true;
        stop = edges(el, () => last, "y", to);
      },
      move(_x, _y, e) {
        last = e;
        to();
      },
      end: () => stop()
    });
    /* the second press on the chosen cell edits it */
    if (again) addEventListener("pointerup", () => !moved && open(), { once: true });
  }
  function carryFill(down: PointerEvent) {
    const R = range(),
      el = live.box();
    if (!R || !el) return;
    down.preventDefault();
    const end = live.ids.indexOf(R.ids[R.ids.length - 1]);
    let n = 0,
      last: PointerEvent | null = null,
      stop = () => {};
    const unpaint = () => {
      for (const d of el.querySelectorAll("[data-filling]")) d.removeAttribute("data-filling");
    };
    const to = () => {
      const h = last && under(last);
      if (!h) return;
      n = Math.max(0, live.ids.indexOf(h.r) - end);
      unpaint();
      for (const id of live.ids.slice(end + 1, end + 1 + n))
        for (const k of R.keys) cellEl({ r: id, k })?.setAttribute("data-filling", "");
    };
    drag(down, {
      cursor: "mt-choosing",
      from: 3,
      start() {
        stop = edges(el, () => last, "y", to);
      },
      move(_x, _y, e) {
        last = e;
        to();
      },
      end(dropped) {
        stop();
        unpaint();
        if (!dropped || !n) return;
        const ids = live.ids.slice(end + 1, end + 1 + n);
        fill(R.ids, ids, R.cols);
        at.a = { r: R.ids[0], k: R.keys[0] };
        at.c = { r: ids[ids.length - 1], k: R.keys[R.keys.length - 1] };
        paint();
      }
    });
  }
  function carryTicks(down: PointerEvent, id: Id) {
    const on = !live.T.state.tick.has(id),
      was = new Set(live.T.state.tick),
      y0 = live.ids.indexOf(id);
    drag(down, {
      cursor: "mt-choosing",
      from: 8,
      move(_x, _y, e) {
        const h = under(e);
        if (!h) return;
        const [a, b] = [y0, live.ids.indexOf(h.r)].sort((m, n) => m - n),
          part = live.ids.slice(a, b + 1),
          ids = live.ids.filter(i => (part.includes(i) ? on : was.has(i)));
        live.T.tick(
          live.ids.filter(i => !ids.includes(i)),
          false
        );
        live.T.tick(ids, true);
      },
      end: () => {}
    });
  }

  return { fit, carryEdge, carryColumn, carryLine, carryCells, carryFill, carryTicks };
}
