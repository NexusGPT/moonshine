/* Where the marks of the charts that stand on a base line go: columns, steps, squares, line and area. */
import { BLUE, type Ctx, clamp, cut, PALE, share, TW, tint, wrap } from "./marks.ts";
import { DIM, fmt, type Item } from "./query.ts";

/* the shared ground: scale, target, names below */
function ground(c: Ctx, top: number, flat: number) {
  const { sp, h, th, q, o, val, T, goal, n } = c;
  const { xs } = q;
  let w = c.w - (c.pr || 0);
  if (goal && !th) w -= TW(`Target ${goal}`) + 10;
  const wk = q.by === "week",
    pg = q.m.unit === "%" && !!q.c && sp.k === "cols",
    ax = !th && (!val || pg) && !flat ? (pg ? 36 : 26) : 0,
    B = (w - ax) / n,
    long = !th && !q.m.time && (q.by === "stage" || !DIM[q.by]?.ord) && xs.some(x => TW(x.n) > B - 6) && B > 30,
    bot = th ? 1 : long || flat === 2 ? 37 : 24,
    ph = h - top - bot,
    mx = Math.max(pg ? Math.max(...q.V.flat()) : q.max, goal),
    y = (v: number) => top + ph - (v / mx) * ph,
    X = (i: number) => ax + (i + 0.5) * B;
  if (!th) {
    const st = [1, 2, 5, 10, 20, 25, 50].find(s => mx / s <= 4) || 100;
    for (let v = 0; v <= mx; v += st)
      if (!v || !flat) {
        o.G.push({ x1: ax, x2: w, y: y(v), z: !v });
        if (ax) T(`g${v}`, pg ? `${v}%` : v, 0, y(v) + 4, "start", "m");
      }
    if (goal) {
      o.goal = { y: y(goal), x: ax, w };
      T("goal", `Target ${goal}`, c.w, y(goal) + 4, "end", "t");
    }
  }
  /* two lines when a name is long, never on top of each other */
  const names = (list: Item[], at: (i: number) => number, band: number) => {
    if (th) return;
    if (q.by === "person" && list.some(x => TW(x.n) > band))
      list = list.map(x => {
        const p = x.n.split(" ");
        return { ...x, n: p.length > 1 ? `${p[0][0]}${p[p.length - 1][0]}` : x.n };
      });
    if (long) {
      list.forEach((x, i) => {
        wrap(x.n, q.by === "stage" ? (band - 2) * 1.1 : band - 5).forEach((s, z) => {
          T(`x${x.v}${z}`, s, at(i), h - 22 + z * 14, "middle", "m");
        });
      });
      return;
    }
    const sm = flat === 2 ? 0.9 : 1,
      ev = Math.max(...list.map(x => TW(x.n) * sm)) + (flat === 2 ? 3 : 11) > band ? 2 : 1;
    let lim = w;
    for (let i = list.length - 1; i >= 0; i--) {
      if (ev === 2 && (list.length - 1 - i) % 2) continue;
      const last = i === list.length - 1 && wk,
        s = cut(list[i].n, (band * ev) / sm - 2),
        z = TW(s) * sm + (last ? 16 : 0),
        p = clamp(at(i), z / 2, w - z / 2);
      if (p + z / 2 > lim) continue;
      T(`x${list[i].v}`, s, p, flat === 2 ? h - 22 : h - 5, "middle", last ? "pill" : flat === 2 ? "m s" : "m");
      lim = p - z / 2 - (flat === 2 ? 2 : 8);
    }
  };
  return { w, ax, ph, B, mx, y, X, bot, top, names, wk, base: top + ph };
}
type Ground = ReturnType<typeof ground>;

/* a pale light behind the latest week */
const glow = (c: Ctx, g: Ground, x: number, bw: number) => {
  if (!c.th && g.wk) c.o.B.push({ k: "glow", x: x - bw / 2, y: g.top - 18, w: bw, h: g.ph + 18, f: "glow", r: 9 });
};

export function cols(c: Ctx) {
  const { q, T, R, hit, val, col, th, n } = c,
    { xs, cs, V, W, m } = q,
    g = ground(c, th ? 2 : val ? 24 : 10, 0),
    { X, B, y } = g,
    bw = Math.min(th ? 14 : 36, B * (th ? 0.62 : 0.56));
  glow(c, g, X(n - 1), Math.min(B - 2, bw + 20));
  g.names(xs, X, B);
  xs.forEach((x, i) => {
    const on = cs.map((_, j) => j).filter(j => V[i][j]);
    if (m.unit === "%" && q.c) {
      const z = Math.max(3, bw / cs.length - 2);
      cs.forEach((_, j) => {
        R(
          `${x.v}|${cs[j].v}`,
          X(i) - bw / 2 + j * (z + 2),
          Math.min(y(V[i][j]), y(0) - 2),
          z,
          Math.max(2, y(0) - y(V[i][j])),
          col(i, j),
          i,
          j,
          { cr: [1, 1, 0, 0] }
        );
      });
    } else {
      let a = 0;
      on.forEach((j, z) => {
        const v = V[i][j],
          gp = z ? (th ? 1 : 2) : 0,
          top = z === on.length - 1;
        R(
          `${x.v}|${cs[j].v}`,
          X(i) - bw / 2,
          y(a + v),
          bw,
          Math.max(2.5, y(a) - y(a + v) - gp),
          x.old ? tint(col(i, j), 0.74) : col(i, j),
          i,
          j,
          {
            cr: [top, top, 0, 0],
            r: th ? 2 : top ? 6 : 2
          }
        );
        a += v;
      });
      if (val && W[i]) T(`v${x.v}`, fmt(m, W[i]), X(i), y(W[i]) - 7, "middle", x.old ? "m hl" : "b hl");
    }
    hit(i, X(i) - B / 2 + 1, g.top - 20, B - 2, g.ph + 20);
  });
}

export function steps(c: Ctx) {
  const { q, T, hit, col, R, th, o, n, h } = c,
    { xs, cs, V, W } = q,
    g = ground(c, th ? 2 : 26, 2),
    { X, B, y } = g,
    bw = Math.min(th ? 9 : 62, B * 0.54);
  g.names(xs, X, B);
  const at = xs.map((_, i) => {
    let a = 0;
    return cs.map((_, j) => {
      const b = a;
      a += V[i][j];
      return [b, a];
    });
  });
  xs.forEach((x, i) => {
    const on = cs.map((_, j) => j).filter(j => V[i][j]);
    on.forEach((j, z) => {
      const [a, b] = at[i][j],
        top = z === on.length - 1;
      R(
        `${x.v}|${cs[j].v}`,
        X(i) - bw / 2,
        y(b),
        bw,
        Math.max(2.5, y(a) - y(b) - (z ? (th ? 1 : 2) : 0)),
        col(i, j),
        i,
        j,
        {
          cr: [top, top, 0, 0],
          r: th ? 2 : top ? 6 : 2
        }
      );
    });
    if (i < n - 1)
      cs.forEach((k, j) => {
        if (V[i][j])
          o.D.push({
            k: `${x.v}|${k.v}`,
            x1: X(i) + bw / 2,
            x2: X(i + 1) - bw / 2,
            p: [y(at[i][j][1]), y(at[i + 1][j][1]), y(at[i][j][0]), y(at[i + 1][j][0])],
            f: col(i, j),
            t: q.c ? `${q.c}:${k.v}` : ""
          });
      });
    if (!th) {
      T(`v${x.v}`, W[i], X(i), y(W[i]) - 8, "middle", "b");
      T(`p${x.v}`, i ? share(W[i], W[i - 1]) : "", X(i), h - 6, "middle", "b s");
    }
    hit(i, X(i) - B / 2, g.top - 22, B, g.ph + 22);
  });
}

export function tiles(c: Ctx) {
  const { q, T, R, hit, val, col, th, o, n } = c,
    { xs, cs, V, W } = q,
    g = ground(c, th ? 1 : val ? 22 : 8, 1),
    { X, B } = g,
    mx = g.mx,
    u = th ? Math.max(1, Math.ceil(mx / 7)) : 1;
  /* the side of one square is the largest that fits */
  let p = 1,
    sz = 0;
  for (let k = 1; k <= 12; k++) {
    const s = Math.min((B * (k === 1 ? 0.72 : 0.82)) / k, g.ph / Math.ceil(mx / u / k), k === 1 ? 36 : 25);
    if (s > sz + 0.6) {
      sz = s;
      p = k;
    }
  }
  if (th) {
    p = 1;
    sz = Math.min(B * 0.8, g.ph / Math.ceil(mx / u));
  }
  const gp = th ? 1 : sz > 18 ? 3 : 2,
    s = sz - gp,
    cw = p === 1 ? Math.min(th ? 13 : 36, B * 0.72) : s,
    bw = p * (cw + gp) - gp;
  if (!th && q.by === "week") {
    const k = xs.findIndex(x => !x.old);
    if (k > 0) o.B.push({ k: "now", x: X(k) - B / 2 + 1, y: 0, w: B * (n - k) - 2, h: g.base + 3, f: "now", r: 11 });
  }
  g.names(xs, X, B);
  xs.forEach((x, i) => {
    let a = 0;
    cs.forEach((k, j) => {
      const v = Math.ceil(V[i][j] / u - 0.001);
      for (let z = 0; z < v; z++, a++)
        R(
          `${x.v}|${k.v}|${z}`,
          X(i) - bw / 2 + (a % p) * (cw + gp),
          g.base - 3 - (Math.floor(a / p) + 1) * sz + gp,
          cw,
          s,
          x.old ? PALE : col(i, j),
          i,
          j,
          { r: th ? 1 : clamp(sz * 0.2, 2, 5), flat: true, drop: true }
        );
    });
    if (val && W[i]) T(`v${x.v}`, W[i], X(i), g.base - 3 - Math.ceil(a / p) * sz - 6, "middle", x.old ? "m" : "b");
    hit(i, X(i) - B / 2 + 1, g.top - 20, B - 2, g.ph + 20);
  });
}

/* line and area share one drawing: the weeks before lie dashed behind the weeks of now */
export function flowline(c: Ctx, area: boolean) {
  const { sp, q, T, hit, val, th, o } = c,
    { xs, cs, V, W, m } = q;
  if (cs.length > 1 && val && !area) c.pr = 16;
  const g = ground(c, th ? 4 : val ? 28 : 14, 0),
    { ax, y, w } = g,
    old = xs.flatMap((x, i) => (x.old ? [i] : [])),
    now = xs.flatMap((x, i) => (x.old ? [] : [i])),
    one = now.length === 1 && old.length > 2,
    cur = one ? [...old.slice(-3), ...now] : now,
    N = cur.length,
    over = !one && old.length >= N && old.length,
    B = (w - ax) / N,
    X = (k: number) => ax + (k + 0.5) * B,
    s = sp.sm !== 0,
    multi = cs.length > 1;
  g.names(
    cur.map(i => xs[i]),
    X,
    B
  );
  if (over)
    o.L.push({
      k: "old",
      p: cur.map((_, k) => [X(k), y(W[old[old.length - N + k]])]),
      f: "#aab3c6",
      d: true,
      s,
      t: ""
    });
  let a = xs.map(() => 0);
  cs.forEach((k, j) => {
    const p = cur.map((i, z) => [X(z), y(V[i][j] + (area ? a[i] : 0))]),
      b = cur.map((i, z) => [X(z), y(area ? a[i] : 0)]);
    if (area) a = a.map((v, i) => v + V[i][j]);
    o.L.push({
      k: `s${k.v}`,
      p,
      b: area || !multi ? b : null,
      fill: area && multi ? 2 : area ? 1 : 0.5,
      f: q.c ? k.col : xs[cur[N - 1]].col || BLUE,
      s,
      t: q.c ? `${q.c}:${k.v}` : ""
    });
  });
  if (!th && !multi) {
    const last = o.L[o.L.length - 1];
    const end = last.p[last.p.length - 1];
    o.B.push({ k: "dots", x: X(N - 1) - 12, y: end[1], w: 24, h: g.base - end[1], f: "dots", c: last.f, r: 0 });
  }
  cur.forEach((i, k) => {
    if (val && (!multi || area)) {
      const v = W[i],
        steep = k > 0 && y(v) - y(W[cur[k - 1]]) > B * 0.8 && !(W[cur[k + 1]] > v);
      T(
        `v${xs[i].v}`,
        fmt(m, v),
        X(k) + (steep ? 6 : 0),
        y(v) - (k === N - 1 ? 14 : steep ? 6 : 11),
        steep ? "start" : "middle",
        "b hl"
      );
    }
    hit(i, X(k) - B / 2 + 1, g.top - 22, B - 2, g.ph + 22);
  });
  if (multi && val && !area)
    cs.forEach((k, j) => {
      const v = V[cur[N - 1]][j];
      if (!cs.some((_, z) => z < j && Math.abs(y(V[cur[N - 1]][z]) - y(v)) < 14))
        T(`e${k.v}`, fmt(m, v), X(N - 1) + 10, y(v) + 4, "start", "b hl");
    });
  o.cross = g.base;
}
