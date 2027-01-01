/* The first width of each column, from what is drawn: its head is never cut; the room left over goes to the name until the
   longest drawn name is whole, then to the columns of words that are cut; never to a switch, a number or an icon. Worked out
   once for a column; a width the person gave comes before it, and nothing moves afterwards. */
import { useEffect, useLayoutEffect, useReducer, useRef } from "react";
import type { Col } from "./model.ts";

/** how wide each part is when nothing holds it back, with the padding of its cell. All are put on the page at once and then
    read: one layout for them all, where one at a time costs the page one for each */
function naturals(parts: Element[]) {
  const copies = parts.map(part => {
    const m = document.createElement("div");
    m.className = "mt mt-measure";
    m.replaceChildren(...[...part.childNodes].map(n => n.cloneNode(true)));
    return m;
  });
  document.body.append(...copies);
  const wide = copies.map(m => Math.ceil(m.getBoundingClientRect().width));
  for (const m of copies) m.remove();
  return wide.map(w => (w ? w + 20 : 0));
}
/** the most an element of these cells lacks to show its words whole */
function cut(cells: Element[]) {
  let most = 0;
  for (const td of cells)
    for (const el of [td, ...td.querySelectorAll("*")])
      if (el.clientWidth && el.scrollWidth > el.clientWidth + 1) most = Math.max(most, el.scrollWidth - el.clientWidth);
  return most;
}
/** how wide the longest word of a label is */
function longest(label: Element) {
  const pen = document.createElement("canvas").getContext("2d");
  if (!pen) return 0;
  pen.font = getComputedStyle(label).font;
  return Math.ceil(Math.max(...(label.textContent ?? "").split(/\s+/).map(w => pen.measureText(w).width)));
}
/** what the head of a column needs, what its drawn cells lack, and how wide their content is */
function needs(box: HTMLElement, id: string, number: boolean) {
  const at = CSS.escape(id),
    head = box.querySelector(`[data-mt-head="${at}"] .mt-hb`),
    cells = [...box.querySelectorAll(`tbody [data-mt-cell="${at}"]`)].slice(0, 30);
  /* a head made for two lines keeps the width its column gives it */
  const label = head?.querySelector("svg ~ span"),
    wraps = !!label && getComputedStyle(label).whiteSpace !== "nowrap";
  /* words are what grows: a switch, a number or a lone icon has what it needs */
  const words =
    !number &&
    cells.some(
      td => /\p{L}{2}/u.test(td.textContent ?? "") && !td.querySelector("input,[role=switch],[role=checkbox]")
    );
  return {
    wraps,
    words,
    cut: words ? cut(cells) : 0,
    /* what is read off the page first, then what has to be put on it, for all columns at once */
    said: head && wraps ? longest(label) + 26 : 0,
    whole: head && !wraps ? head : null,
    cells
  };
}
type Need = { wraps: boolean; words: boolean; cut: number; head: number; used: number };
/** what each column needs: everything is read from the table as drawn, then measured free of it in one go */
function needsOf(box: HTMLElement, cols: { id: string; number: boolean }[]): Map<string, Need> {
  const read = cols.map(c => ({ id: c.id, ...needs(box, c.id, c.number) })),
    wide = naturals(read.flatMap(n => (n.whole ? [n.whole, ...n.cells] : n.cells)));
  let at = 0;
  return new Map(
    read.map(n => {
      /* the head has its menu and its edge beside the words; one on two lines keeps its longest word whole, and air after it */
      const head = n.whole ? wide[at] + 12 : n.said,
        from = n.whole ? at + 1 : at;
      at = from + n.cells.length;
      const used = n.cells.length ? Math.max(0, ...wide.slice(from, at)) : Number.POSITIVE_INFINITY;
      return [n.id, { wraps: n.wraps, words: n.words, cut: n.cut, head, used }];
    })
  );
}
const isFigure = <R>(c: Col<R>) =>
  c.kind === "num" || c.kind === "money" || c.kind === "pct" || c.kind === "rate" || c.kind === "chk";

export function useWidths<R>(
  box: { current: HTMLDivElement | null },
  cols: Col<R>[],
  own: { [id: string]: number },
  wide: number,
  lines: number,
  /** the width the name column starts with */
  nameAsked: number
) {
  /* the widest each column was found to want, kept over drawings: a column that got its room shows nothing cut any more */
  const wants = useRef<{ [id: string]: number }>({});
  const auto = useRef<{ [id: string]: number }>({}),
    [, redraw] = useReducer((n: number) => n + 1, 0),
    was = useRef({ wide: 0, drawn: "", born: 0, touched: false });
  useEffect(() => {
    const el = box.current?.closest(".mt-wrap"),
      touch = () => {
        was.current.touched = true;
      };
    el?.addEventListener("pointerdown", touch, true);
    el?.addEventListener("keydown", touch, true);
    return () => {
      el?.removeEventListener("pointerdown", touch, true);
      el?.removeEventListener("keydown", touch, true);
    };
  }, [box]);
  /* after every drawing: it does nothing once each column shown has its width */
  useLayoutEffect(() => {
    const el = box.current,
      body = el?.querySelector("tbody");
    if (!el || !wide || !lines || !body?.querySelector("[data-mt-cell]")) return;
    /* until the person does something, what the lines say may still arrive; a window of another width starts over */
    const last = was.current,
      born = last.born || Date.now(),
      settling = !last.touched && Date.now() - born < 3000,
      drawn = settling ? `${lines}:${body.textContent?.length}` : last.drawn,
      again = last.wide !== wide || last.drawn !== drawn;
    /* what was drawn: a drawing is asked again only when a width differs from it */
    const before = auto.current;
    if (again) auto.current = {};
    if (last.wide !== wide) wants.current = {};
    const fresh = cols.filter(c => auto.current[c.id] === undefined && own[c.id] === undefined);
    was.current = { ...last, wide, drawn, born };
    if (!fresh.length) return;
    const next: { [id: string]: number } = {},
      need = needsOf(
        el,
        fresh.map(c => ({ id: c.id, number: isFigure(c) }))
      );
    for (const c of fresh) next[c.id] = Math.min(360, Math.max(c.w, need.get(c.id)?.head ?? 0));
    /* a column added later takes its own width alone: no other moves */
    if (again) {
      /* what each wants: its width as drawn and what is cut off there */
      const note = (id: string, lack: number) => {
        const drawn = el.querySelector<HTMLElement>(`[data-mt-head="${CSS.escape(id)}"]`)?.offsetWidth ?? 0;
        if (lack > 0) wants.current[id] = Math.max(wants.current[id] ?? 0, drawn + lack + 2);
      };
      for (const c of fresh) note(c.id, need.get(c.id)?.cut ?? 0);
      note("name", cut([...el.querySelectorAll("tbody td.mt-nm")].slice(0, 30)));
      share(cols, fresh, need, next, own, wide, own.name ?? nameAsked, wants.current);
    }
    Object.assign(auto.current, next);
    if (Object.keys(next).some(id => next[id] !== (before[id] ?? cols.find(c => c.id === id)?.w))) redraw();
  });
  return auto.current;
}

/** the room left goes to the name, then to the columns of words that are cut; a table too wide gives up air */
function share<R>(
  cols: Col<R>[],
  fresh: Col<R>[],
  need: Map<string, Need>,
  next: { [id: string]: number },
  own: { [id: string]: number },
  wide: number,
  name: number,
  wants: { [id: string]: number }
) {
  const spare = wide - name - cols.reduce((sum, c) => sum + (own[c.id] ?? next[c.id] ?? c.w), 0);
  /* the air a column holds beyond its head and its widest content: given up only for a name, or when all is too wide */
  const air = fresh.flatMap(c => {
      const n = need.get(c.id);
      if (!n || n.wraps) return [];
      const free = next[c.id] - Math.max(n.head, Math.min(n.used, next[c.id]), wants[c.id] ?? 0, c.min ?? 64);
      return free > 0 ? [{ id: c.id, free }] : [];
    }),
    loose = air.reduce((sum, x) => sum + x.free, 0);
  const lacked = own.name === undefined ? Math.max(0, Math.min(420, wants.name ?? 0) - name) : 0,
    given = Math.min(lacked, Math.max(0, spare + loose));
  if (given > 0) next.name = name + given;
  const left = spare - given,
    taken = Math.min(loose, Math.max(0, -left));
  if (taken) for (const x of air) next[x.id] -= Math.ceil((x.free * taken) / loose);
  /* the columns of words that are cut take what is left, and what the others still do not need */
  const short = fresh.flatMap(c => {
      const by = Math.min(360, wants[c.id] ?? 0) - next[c.id];
      return need.get(c.id)?.words && by > 0 ? [{ id: c.id, by }] : [];
    }),
    asked = short.reduce((sum, x) => sum + x.by, 0),
    rest = loose - taken,
    room = Math.min(asked, Math.max(0, left) + rest),
    borrowed = Math.max(0, room - Math.max(0, left));
  if (borrowed && rest) for (const x of air) next[x.id] -= Math.floor((((x.free * rest) / loose) * borrowed) / rest);
  if (room) for (const x of short) next[x.id] += Math.floor((x.by * room) / asked);
  narrow(fresh, need, next, Math.max(0, -left - taken));
}

/** a table still a little too wide: the columns of words give it up, and end with dots; one far too wide scrolls as it is */
function narrow<R>(fresh: Col<R>[], need: Map<string, Need>, next: { [id: string]: number }, over: number) {
  if (!over) return;
  const give = fresh.flatMap(c => {
      const n = need.get(c.id);
      const by = n?.words ? next[c.id] - Math.max(n.head, c.min ?? 0, c.w * 0.77, 116) : 0;
      return by > 0 ? [{ id: c.id, by }] : [];
    }),
    all = give.reduce((sum, x) => sum + x.by, 0);
  if (all >= over) for (const x of give) next[x.id] -= Math.ceil((x.by * over) / all);
}
