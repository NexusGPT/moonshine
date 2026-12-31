/* The marks a chart is made of, before they are drawn, and the helpers every layout shares. */
import type { Result, Spec } from "./query.ts";

export type Rect = {
  k: string;
  x: number;
  y: number;
  w: number;
  h: number;
  f: string;
  r: number;
  /** the edge it grows from: up, or to the right */
  e: "x" | "y" | "";
  /** what it stands for, "client:Name|stage:Selected": marks that share it light up together */
  t: string;
  i: number;
  /** which corners are round */
  cr?: (boolean | number)[];
  flat?: boolean;
  drop?: boolean;
  bg?: boolean;
  key?: boolean;
  cap?: boolean;
};
export type Text = { k: string; s: string; x: number; y: number; a: "start" | "middle" | "end"; c: string };
export type Line = {
  k: string;
  p: number[][];
  b?: number[][] | null;
  fill?: number;
  f: string;
  s: boolean;
  t: string;
  d?: boolean;
};
export type Arc = {
  k: string;
  i: number;
  cx: number;
  cy: number;
  ro: number;
  ri: number;
  a: number;
  b: number;
  f: string;
  t: string;
};
export type Dot = {
  k: string;
  cx: number;
  cy: number;
  r: number;
  f: string;
  t: string;
  score: number;
  years: number;
  place: string;
  base: number;
  lx: number;
};
export type Flow = { k: string; x: number[][]; t: number[]; b: number[]; f: string; tk: string };
export type Ramp = { k: string; x1: number; x2: number; p: number[]; f: string; t: string };
export type Glow = {
  k: string;
  x: number;
  y: number;
  w: number;
  h: number;
  f: "glow" | "now" | "dots";
  r: number;
  c?: string;
};
export type Grid = { x1: number; x2: number; y: number; z: boolean };
export type Hit = { i: number; x: number; y: number; w: number; h: number };

export type Scene = {
  w: number;
  h: number;
  B: Glow[];
  D: Ramp[];
  R: Rect[];
  A: Arc[];
  P: Dot[];
  L: Line[];
  F: Flow[];
  T: Text[];
  G: Grid[];
  H: Hit[];
  q: Result;
  th: boolean;
  k: Spec["k"];
  id: string;
  cross?: number;
  avg?: { y: number; x: number; w: number };
  goal?: { y: number; x: number; w: number };
  gx?: { x: number; y: number; h: number };
};

export type Ctx = {
  sp: Spec;
  w: number;
  h: number;
  /** a small picture: no words */
  th: boolean;
  o: Scene;
  q: Result;
  n: number;
  val: boolean;
  goal: number;
  pr?: number;
  tok(i: number, j: number): string;
  col(i: number, j: number): string;
  T(k: string, s: string | number, x: number, y: number, a?: Text["a"], c?: string): void;
  hit(i: number, x: number, y: number, w: number, h: number): void;
  R(k: string, x: number, y: number, w: number, h: number, f: string, i: number, j: number, more?: Partial<Rect>): Rect;
};

export const BLUE = "#2f5cf2";
export const PALE = "#dde4f1";
export const TRACK = "#eff2f8";
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const share = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "");

let pen: CanvasRenderingContext2D | null = null;
const widths = new Map<string, number>();
document.fonts?.ready.then(() => widths.clear());
/* real text widths, so a name is cut only when it does not fit */
export function TW(s: string | number): number {
  const key = String(s);
  let w = widths.get(key);
  if (w === undefined) {
    pen ??= document.createElement("canvas").getContext("2d");
    if (!pen) return key.length * 6.5;
    pen.font = "500 12px Inter, sans-serif";
    w = pen.measureText(key).width;
    widths.set(key, w);
  }
  return w;
}
export function cut(v: string | number, w: number): string {
  const s = String(v);
  if (TW(s) <= w) return s;
  let n = s.length - 1;
  while (n > 1 && TW(`${s.slice(0, n)}…`) > w) n--;
  return n < 3 ? "" : `${s.slice(0, n).trimEnd()}…`;
}
/** two short lines of one label */
export function wrap(s: string, w: number): string[] {
  const o = [""];
  for (const x of s.split(" ")) {
    const t = `${o[o.length - 1]} ${x}`.trim();
    if (TW(t) <= w || !o[o.length - 1]) o[o.length - 1] = t;
    else o.push(x);
  }
  return o.length < 3 ? o.map(x => cut(x, w)) : [cut(o[0], w), cut(o.slice(1).join(" "), w)];
}

const rgb = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
export const tint = (h: string, q: number) =>
  h[0] !== "#"
    ? h
    : `rgb(${rgb(h)
        .map(x => Math.round(x + (255 - x) * q))
        .join()})`;
export const deep = (h: string, q: number) =>
  h[0] !== "#"
    ? h
    : `rgb(${rgb(h)
        .map(x => Math.round(x * (1 - q)))
        .join()})`;
export const dark = (h: string) => {
  const [r, g, b] = rgb(h);
  return r * 0.3 + g * 0.59 + b * 0.11 < 150;
};
export const Z = (v: number) => (+v).toFixed(1);
