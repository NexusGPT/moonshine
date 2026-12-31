/* The board is 12 columns of short rows: a tile has a place and a size in them. Moving or removing one tile makes the
   others give room, and never leaves a hole. */

import { APPWORDS } from "../words.ts";
import type { Spec } from "./query.ts";

export type Opts = { ord?: string; only?: string; dt?: number; mf?: number; cr?: number };
export type Tile = {
  id: string;
  t: "chart" | "turn" | "needs";
  x: number;
  y: number;
  w: number;
  h: number;
  s?: Spec;
  o?: Opts;
};
type Box = Pick<Tile, "x" | "y" | "w" | "h">;

export const copy = <T>(x: T): T => structuredClone(x);
export const hit = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export function compact(L: Tile[], m?: Tile): Tile[] {
  const P: Tile[] = [];
  [...L]
    .sort((a, b) => a.y - b.y || (a === m ? -1 : b === m ? 1 : 0) || a.x - b.x)
    .forEach(t => {
      while (t.y > 0 && !P.some(p => hit({ ...t, y: t.y - 1 }, p))) t.y--;
      while (P.some(p => hit(t, p))) t.y++;
      P.push(t);
    });
  return L;
}

/** Move or resize one tile: a tile of a fitting size swaps places with it, the others make room. */
export function resolve(list: Tile[], id: string, to: Partial<Box>): Tile[] {
  const L = copy(list),
    m = L.find(t => t.id === id);
  if (!m) return L;
  const o = { ...m };
  Object.assign(m, to);
  m.w = Math.min(12, m.w);
  m.x = Math.max(0, Math.min(12 - m.w, m.x));
  m.y = Math.max(0, m.y);
  const under = L.filter(t => t !== m && hit(t, m));
  if (!("w" in to) && under.length) {
    const c = { x: m.x + m.w / 2, y: m.y + m.h / 2 },
      h = under.find(t => c.x >= t.x && c.x <= t.x + t.w && c.y >= t.y && c.y <= t.y + t.h);
    if (h && h.w <= o.w && h.h <= o.h && (h.y !== m.y || h.h === m.h)) {
      if (h.w === o.w) m.x = h.x;
      h.x = o.x;
      h.y = o.y;
    }
  }
  const push = (a: Tile, n = 0) => {
    if (n < 60)
      L.forEach(t => {
        if (t !== a && t !== m && hit(t, a)) {
          t.y = a.y + a.h;
          push(t, n + 1);
        }
      });
  };
  push(m);
  return compact(L, m);
}

/** The tiles laid out again in the order given, line after line, each keeping its size. */
export function inOrder(list: Tile[]): Tile[] {
  let x = 0,
    y = 0,
    high = 0;
  return copy(list).map(t => {
    if (x + t.w > 12) {
      y += high;
      x = 0;
      high = 0;
    }
    const at = { ...t, x, y };
    x += t.w;
    high = Math.max(high, t.h);
    return at;
  });
}

/** A removed tile leaves no hole: its line shares the width, else the tile above or below grows. */
export function close(list: Tile[], r: Tile): Tile[] {
  const L = copy(list).filter(t => t.id !== r.id),
    row = L.filter(t => t.y === r.y && t.h === r.h);
  if (row.length && row.some(t => t.x + t.w === r.x || r.x + r.w === t.x)) {
    const all = [...row].sort((a, b) => a.x - b.x),
      x0 = Math.min(r.x, all[0].x),
      W = all.reduce((a, t) => a + t.w, r.w),
      had = W - r.w,
      last = all[all.length - 1];
    if (W === Math.max(r.x + r.w, last.x + last.w) - x0) {
      let x = x0;
      all.forEach((t, i) => {
        const w = i === all.length - 1 ? x0 + W - x : Math.round((t.w / had) * W);
        t.x = x;
        t.w = w;
        x += w;
      });
      return compact(L);
    }
  }
  const v = L.find(t => t.x === r.x && t.w === r.w && (t.y + t.h === r.y || r.y + r.h === t.y));
  if (v) {
    v.h += r.h;
    v.y = Math.min(v.y, r.y);
  }
  return compact(L);
}

/** The first free place of that size. */
export function spot(L: Tile[], w: number, h: number) {
  for (let y = 0; ; y++) for (let x = 0; x <= 12 - w; x++) if (!L.some(t => hit(t, { x, y, w, h }))) return { x, y };
}

const figure = (id: string, m: string, by: string, x: number): Tile => ({
  id,
  t: "chart",
  x,
  y: 0,
  w: 3,
  h: 2,
  s: { m, by, k: "figure" }
});

/** The Home a person starts with. */
export const FIRST: Tile[] = [
  figure("f1", "need", "client", 0),
  figure("f2", "rev", "client", 3),
  figure("f3", "rep", "channel", 6),
  figure("f4", "int", "client", 9),
  { id: "fn", t: "chart", x: 0, y: 2, w: 8, h: 10, s: { m: "reach", by: "stage", c: "client", k: "flow" } },
  { id: "tn", t: "turn", x: 8, y: 2, w: 4, h: 18 },
  { id: "nd", t: "needs", x: 0, y: 12, w: 5, h: 8 },
  {
    id: "wk",
    t: "chart",
    x: 5,
    y: 12,
    w: 3,
    h: 8,
    s: { m: "sel", by: "week", k: "tiles", per: 4, cmp: 1, n: APPWORDS.stage(1) }
  }
];
