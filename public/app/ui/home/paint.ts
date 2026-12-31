/* A chart is placed, drawn and moved here: one box, the last drawing of its key, and a spring between the two. */
import type { Facts } from "./facts.ts";
import { PALETTE, stages } from "./facts.ts";
import { cols, flowline, steps, tiles } from "./layouts.ts";
import { bars, dots, flow, parts, ring } from "./layouts-round.ts";
import { BLUE, type Ctx, type Rect, type Scene, Z } from "./marks.ts";
import { fmt, type Page, run, type Spec } from "./query.ts";
import { draw, esc, svg } from "./svg.ts";

export const calm = () =>
  document.documentElement.classList.contains("still") || matchMedia("(prefers-reduced-motion: reduce)").matches;
const spring = (t: number) => 1 - Math.exp(-7 * t) * (Math.cos(6 * t) + 0.9 * Math.sin(6 * t));
const frames = new Map<string, number>();
/* a change of shape starts fast and settles without passing it */
const settle = (t: number) => 1 - (1 - t) ** 3;
export function tween(key: string, ms: number, fn: (q: number) => void, ease = spring) {
  cancelAnimationFrame(frames.get(key) ?? 0);
  if (calm()) return fn(1);
  const t0 = performance.now(),
    step = (t: number) => {
      const q = Math.min(1, (t - t0) / ms);
      fn(q === 1 ? 1 : ease(q));
      if (q < 1) frames.set(key, requestAnimationFrame(step));
    };
  fn(0);
  frames.set(key, requestAnimationFrame(step));
}

export function scene(F: Facts, page: Page, sp: Spec, w: number, h: number, th: boolean, id: string): Scene {
  const q = run(F, sp, page),
    { xs, cs } = q,
    o: Scene = { w, h, B: [], D: [], R: [], A: [], P: [], L: [], F: [], T: [], G: [], H: [], q, th, k: sp.k, id };
  if (!q.n) return o;
  const tok = (i: number, j: number) =>
      [
        [q.by, xs[i]?.v],
        [q.c, cs[j]?.v]
      ]
        .filter(a => a[0])
        .map(a => a.join(":"))
        .join("|"),
    col = (i: number, j: number) => (q.c ? cs[j].col : xs[i].col),
    rr = th ? 1.5 : 5;
  const ctx: Ctx = {
    sp,
    w,
    h,
    th,
    o,
    q,
    n: xs.length,
    val: sp.val !== 0 && !th,
    goal: Number(sp.goal) || 0,
    tok,
    col,
    T: (k, s, x, y, a = "middle", c = "") => {
      o.T.push({ k, s: String(s), x, y, a, c });
    },
    hit: (i, x, y, hw, hh) => {
      if (!th) o.H.push({ i, x, y, w: hw, h: hh });
    },
    R: (k, x, y, rw, rh, f, i, j, more) => {
      const r: Rect = { k, x, y, w: Math.max(0, rw), h: Math.max(0, rh), f, r: rr, e: "y", t: tok(i, j), i, ...more };
      o.R.push(r);
      return r;
    }
  };
  if (sp.k === "cols") cols(ctx);
  else if (sp.k === "steps") steps(ctx);
  else if (sp.k === "tiles") tiles(ctx);
  else if (sp.k === "line") flowline(ctx, false);
  else if (sp.k === "area") flowline(ctx, true);
  else if (sp.k === "bars") bars(ctx);
  else if (sp.k === "ring") ring(ctx);
  else if (sp.k === "share") parts(ctx);
  else if (sp.k === "dots") dots(ctx, F, page, stage => PALETTE[Math.max(0, stages().indexOf(stage))]);
  else if (sp.k === "flow") flow(ctx);
  return o;
}

/** what a box holds: the scene drawn there last, for the pointer and for the next travel */
export type Drawn = { scene: Scene; size: string };
export const drawn = new WeakMap<Element, Drawn>();
const last = new Map<string, Scene>();
let uid = 0;

export function paint(el: HTMLElement, F: Facts, page: Page, sp: Spec, key: string, quick = false) {
  const w = Math.floor(el.clientWidth),
    h = Math.floor(el.clientHeight);
  if (w < 20 || h < 10) return;
  const b = scene(F, page, sp, w, h, false, `p${++uid}`);
  drawn.set(el, { scene: b, size: `${w}x${h}` });
  if (!b.q.n || (b.q.tot === 0 && sp.k !== "dots")) {
    const none = document.createElement("div");
    none.className = "no7";
    none.textContent = sp.m === "rep" || sp.m === "late" ? "No reply waits" : "No data for this choice";
    cancelAnimationFrame(frames.get(key) ?? 0);
    el.replaceChildren(none);
    last.delete(key);
    return;
  }
  const a = last.get(key) ?? null;
  last.set(key, b);
  if (quick || (a && a.w === w && a.h === h && sameMarks(a, b) && el.firstElementChild)) {
    cancelAnimationFrame(frames.get(key) ?? 0);
    draw(el, svg(null, b, 1));
    return;
  }
  const from = a && a.w === b.w && a.h === b.h ? a : a && a.k === b.k ? a : a ? { ...a, R: [], T: [], D: [] } : null;
  /* the first drawing grows with its spring; a chart that changes takes its new shape in 300 ms */
  if (b.k === a?.k) tween(key, 300, q => draw(el, svg(from, b, q)), settle);
  else tween(key, 620, q => draw(el, svg(from, b, q)));
}
const sameMarks = (a: Scene, b: Scene) =>
  a.k === b.k && JSON.stringify([a.R, a.T, a.L, a.A, a.F, a.P]) === JSON.stringify([b.R, b.T, b.L, b.A, b.F, b.P]);

/** The small picture of a chart. */
export function thumb(F: Facts, page: Page, sp: Spec, w = 100, h = 44): string {
  const id = `t${++uid}`,
    b = scene(F, page, { ...sp, goal: 0 }, w, h, true, id);
  const open = `<svg xmlns="http://www.w3.org/2000/svg" class="pl" width="${w}" height="${h}">`;
  if (sp.k === "figure")
    return `${open}<text x="${w / 2}" y="${h / 2 + 8}" text-anchor="middle" class="tf">${esc(fmt(b.q.m, b.q.tot))}</text></svg>`;
  if (sp.k === "table") {
    const W = b.q.W.slice(0, Math.max(2, Math.floor(h / 9))),
      mx = Math.max(...W, 1),
      st = h / W.length;
    return `${open}${W.map((v, i) => `<rect x="0" y="${Z(i * st + st / 2 - 2)}" width="${Z(w * (0.26 + ((i * 7) % 4) * 0.04))}" height="3.6" rx="1.8" fill="#cdd5e4"/><rect x="${Z(w * 0.5)}" y="${Z(i * st + st / 2 - 2)}" width="${Z(Math.max(3, (v / mx) * w * 0.5))}" height="3.6" rx="1.8" fill="${BLUE}" opacity="${Z(1 - i * 0.14)}"/>`).join("")}</svg>`;
  }
  return svg(null, b, 1);
}
