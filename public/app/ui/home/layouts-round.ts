/* Where the marks of the other charts go: bars, ring, shares, people and the funnel. */

import { fourLayers } from "../screen-dash.ts";
import type { Facts } from "./facts.ts";
import { type Ctx, clamp, cut, dark, share, TRACK, TW } from "./marks.ts";
import { fmt, type Page, rowsOf } from "./query.ts";

export function bars(c: Ctx) {
  const { q, T, R, hit, val, col, th, o, w, h, n, goal } = c,
    { xs, cs, V, W, m } = q,
    all = W.reduce((a, v) => a + v, 0),
    pc = !th && val && !!m.add && !goal && w > 230,
    mx = Math.max(q.max, goal);
  const gt = goal && !th && goal <= mx ? 19 : 0,
    rh = Math.min((h - gt) / n, th ? 11 : 88),
    two = !th && rh >= 39,
    vw = th || !val || two ? 0 : pc ? 70 : 34,
    lw = th || two ? 0 : Math.min(w * 0.46, Math.max(...xs.map(x => TW(x.n))) + 14),
    bt = th ? Math.min(6, rh * 0.6) : two ? clamp(rh * 0.2, 8, 16) : clamp(rh * 0.46, 6, 16),
    bw = w - lw - vw,
    y0 = th ? (h - rh * n) / 2 : gt;
  xs.forEach((x, i) => {
    const cy = y0 + rh * i + (two ? rh / 2 + bt / 2 + 5 : rh / 2),
      ty = two ? cy - bt / 2 - 9 : cy + 4;
    if (!th) {
      R(`bg${x.v}`, lw, cy - bt / 2, bw, bt, TRACK, i, 0, { t: "", flat: true, r: bt / 2, bg: true });
      T(`x${x.v}`, cut(x.n, two ? w - 90 : lw - 8), 0, ty, "start", "");
    }
    let a = 0;
    const on = cs.map((_, j) => j).filter(j => V[i][j]);
    on.forEach((j, z) => {
      const v = V[i][j],
        gp = z ? 2 : 0,
        first = !z,
        last = z === on.length - 1;
      R(
        `${x.v}|${cs[j].v}`,
        lw + (a / mx) * bw + gp,
        cy - bt / 2,
        Math.max(3, (v / mx) * bw - gp),
        bt,
        col(i, j),
        i,
        j,
        {
          e: "x",
          cr: [first, last, last, first],
          r: th ? 1.5 : bt / 2,
          cap: !q.c && !th && (v / mx) * bw > 14
        }
      );
      a += v;
    });
    if (val) {
      T(`v${x.v}`, fmt(m, W[i]), pc ? w - 38 : w, ty, "end", "b");
      if (pc) T(`p${x.v}`, share(W[i], all) || "0%", w, ty, "end", "m");
    }
    hit(i, -6, y0 + rh * i + 1, w + 12, rh - 2);
  });
  if (goal && !th && goal <= mx) {
    const x = lw + (goal / mx) * bw,
      s = `Target ${goal}`;
    o.gx = { x, y: gt - 4, h: gt + rh * n };
    T("goal", s, clamp(x, TW(s) / 2, w - TW(s) / 2), 11, "middle", "t");
  }
}

export function ring(c: Ctx) {
  const { q, T, hit, th, o, w, h, n, tok, R } = c,
    { xs, W, m } = q,
    k = Math.min(n, 7),
    side = !th && w > 250 && h < w * 0.98,
    below = !th && !side && h > 150,
    lb = below ? k * 24 + 10 : 0,
    R0 = Math.max(8, Math.min((side ? w * (w < 380 ? 0.41 : 0.46) : w) / 2, (h - lb) / 2, 150) - (th ? 1 : 3)),
    cx = side ? R0 + 3 : w / 2,
    cy = side || !below ? h / 2 : (h - lb) / 2,
    tk = th ? Math.max(4, R0 * 0.36) : clamp(R0 * 0.25, 9, 30),
    s = W.reduce((x, y) => x + y, 0) || 1,
    gap = W.filter(Boolean).length > 1 ? (th ? 1 : 3) / R0 : 0;
  let a = -Math.PI / 2;
  xs.forEach((x, i) => {
    const b = a + (W[i] / s) * Math.PI * 2;
    if (W[i])
      o.A.push({
        k: x.v,
        i,
        cx,
        cy,
        ro: R0,
        ri: R0 - tk,
        a: a + gap / 2,
        b: Math.max(a + gap / 2 + 0.03, Math.min(b - gap / 2, a + Math.PI * 2 - 0.002)),
        f: x.col,
        t: tok(i, 0)
      });
    a = b;
  });
  if (th) return;
  const inner = 2 * (R0 - tk) - 10,
    cap = TW(m.n) * 0.94 < inner && R0 > 44;
  T("tot", fmt(m, q.tot), cx, cy + (cap ? R0 * 0.06 : R0 * 0.13), "middle", R0 > 70 ? "h" : "h2");
  if (cap) T("cap", m.n, cx, cy + R0 * 0.06 + 17, "middle", "m c");
  if (!side && !below) return;
  const lx = side ? cx + R0 + (w < 380 ? 20 : 28) : 0,
    lh = side ? Math.min(50, h / k) : 24,
    ly = side ? cy - (lh * k) / 2 : h - lh * k,
    mt = lh >= 37;
  xs.slice(0, k).forEach((x, i) => {
    const y = ly + lh * (i + 0.5) - (mt ? 5 : 0);
    R(`l${x.v}`, lx, y - 4.5, 9, 9, x.col, i, 0, { r: 3, flat: true, e: "", key: true });
    T(`n${x.v}`, cut(x.n, w - lx - 84), lx + 17, y + 4, "start");
    T(`v${x.v}`, fmt(m, W[i]), w - 37, y + 4, "end", "b");
    T(`p${x.v}`, share(W[i], s) || "0%", w, y + 4, "end", "m");
    if (mt) {
      R(`t${x.v}`, lx, y + 12, w - lx, 4, TRACK, i, 0, { r: 2, flat: true, t: "", bg: true });
      R(`m${x.v}`, lx, y + 12, Math.max(4, (W[i] / s) * (w - lx)), 4, x.col, i, 0, { r: 2, e: "x" });
    }
    hit(i, lx - 7, ly + lh * i + 1, w - lx + 14, lh - 2);
  });
}

export function parts(c: Ctx) {
  const { q, T, hit, th, o, w, h, n, R } = c,
    { xs, W, m } = q,
    s = W.reduce((x, y) => x + y, 0) || 1,
    k = Math.min(n, 8),
    strip = !th && h < 62,
    bh = th ? 15 : strip ? Math.min(12, h) : clamp(h * 0.25, 26, 72),
    y0 = th ? (h - bh) / 2 : 0,
    on = xs.map((_, i) => i).filter(i => W[i]);
  let a = 0;
  on.forEach((i, z) => {
    const x = xs[i],
      b = (W[i] / s) * w,
      first = !z,
      last = z === on.length - 1;
    R(`${x.v}|`, a, y0, Math.max(2, b - (last ? 0 : th ? 1 : 3)), bh, x.col, i, 0, {
      e: "x",
      cr: [first, last, last, first],
      r: th ? 2.5 : Math.min(9, bh / 2)
    });
    if (!th && bh >= 26 && b > 46)
      T(`i${x.v}`, share(W[i], s), a + 12, y0 + bh / 2 + 4.5, "start", dark(x.col) ? "w" : "b");
    a += b;
  });
  if (th) return;
  let e = 0;
  on.forEach(i => {
    const b = (W[i] / s) * w;
    hit(i, e, 0, b - 2, bh);
    e += b;
  });
  if (strip) return;
  const y1 = bh + (h > 150 ? 14 : 6),
    lh = Math.min(62, (h - y1) / k);
  xs.slice(0, k).forEach((x, i) => {
    const y = y1 + lh * (i + 0.5);
    if (i) o.G.push({ x1: 0, x2: w, y: y1 + lh * i, z: false });
    R(`l${x.v}`, 0, y - 4.5, 9, 9, x.col, i, 0, { r: 3, flat: true, e: "", key: true });
    T(`n${x.v}`, cut(x.n, w - 96), 17, y + 4, "start");
    T(`v${x.v}`, fmt(m, W[i]), w - 42, y + 4, "end", "b");
    T(`p${x.v}`, share(W[i], s) || "0%", w, y + 4, "end", "m");
    hit(i, -6, y1 + lh * i + 1, w + 12, lh - 2);
  });
}

export function dots(c: Ctx, F: Facts, page: Page, colour: (stage: string) => string) {
  const { sp, q, T, th, o, w, h } = c,
    l = rowsOf(F, sp, page)
      .filter(r => r.score !== "")
      .map(r => ({
        person: String(r.person),
        years: Number(r.years) || 0,
        score: Number(r.score) || 0,
        place: String(r.place),
        stage: String(r.stage)
      }));
  if (!l.length) return;
  const sl = !th && (h < 130 || w < 220),
    L = th || sl ? 4 : 30,
    Bt = th || sl ? 4 : 36,
    tp = th || sl ? 4 : 20,
    x0 = Math.max(0, Math.min(...l.map(p => p.years)) - 2),
    xm = Math.max(...l.map(p => p.years)) + 2 - x0,
    ym = [Math.max(0, Math.min(...l.map(p => p.score)) - 10), 104];
  let r = th ? 2.8 : sl ? 6 : 15;
  const pad = r + 2,
    X = (v: number) => L + pad + ((v - x0) / xm) * (w - L - pad * 2),
    Y = (v: number) => tp + ((ym[1] - v) / (ym[1] - ym[0])) * (h - Bt - tp);
  if (!th && !sl) {
    l.forEach((a, i) => {
      l.slice(i + 1).forEach(b => {
        r = Math.min(r, Math.max(10.5, Math.hypot(X(a.years) - X(b.years), Y(a.score) - Y(b.score)) / 1.7));
      });
    });
    [25, 50, 75, 100]
      .filter(v => v >= ym[0])
      .forEach(v => {
        o.G.push({ x1: L, x2: w, y: Y(v), z: false });
        T(`g${v}`, v, 0, Y(v) + 4, "start", "m");
      });
    for (let v = Math.ceil(x0 / 5) * 5; v <= xm + x0; v += xm > 20 ? 10 : 5) T(`q${v}`, v, X(v), h - 20, "middle", "m");
    T("ql", "Years of experience", L + (w - L) / 2, h - 3, "middle", "m");
    T("yl", "Score", 0, 9, "start", "m");
    const mean = Math.round(l.reduce((a, p) => a + p.score, 0) / l.length);
    o.avg = { y: Y(mean), x: L, w };
    T("av", `Average ${mean}`, w, Y(mean) - 6, "end", "m s");
  }
  l.forEach(p => {
    o.P.push({
      k: p.person,
      cx: X(p.years),
      cy: Y(p.score),
      r,
      f: q.c === "stage" ? colour(p.stage) : sp.col || "#2f5cf2",
      t: `person:${p.person}`,
      score: p.score,
      years: p.years,
      place: p.place,
      base: h - Bt + 6,
      lx: L
    });
  });
}

/** The funnel's bands: a layer per colour, as high as the square root of the people, so a small stage stays readable. */
export function flow(c: Ctx) {
  const { q, w, h, o } = c,
    { xs, W } = q,
    n = xs.length,
    x = xs.map((_, i) => [(i * w) / n, w / n]),
    layers = fourLayers(q.cs.map((k, j) => ({ name: k.v, v: xs.map((_, i) => q.V[i][j]) }))),
    cs = layers.map(l => q.cs.find(k => k.v === l.name) ?? { v: l.name, n: l.name, col: "#b7bdca" }),
    vals = layers.map(l => l.v),
    total = x.map((_, k) => vals.reduce((a, v) => a + v[k], 0)),
    max = Math.max(1, W[0]),
    /* a stage nobody reached stays a hairline to the end: it reads as zero */
    high = total.map(t => (t ? Math.max(5, Math.sqrt(t / max) * h) : 3.5)),
    out = vals.map((): { t: number[]; b: number[] } => ({ t: [], b: [] }));
  x.forEach((_, k) => {
    let y = (h - high[k]) / 2;
    vals.forEach((v, j) => {
      const s = total[k] ? (v[k] / total[k]) * high[k] : j ? 0 : high[k];
      out[j].t.push(y);
      y += s;
      out[j].b.push(y);
    });
  });
  cs.forEach((k, j) => {
    o.F.push({ k: k.v, x, t: out[j].t, b: out[j].b, f: k.col || xs[0].col, tk: q.c ? `${q.c}:${k.v}` : "" });
  });
}
