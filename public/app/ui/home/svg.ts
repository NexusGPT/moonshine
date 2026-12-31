/* A scene becomes SVG, part way from the scene before it: what stays travels to its new place, what is new grows in.
   The markup is read by the browser's own SVG reader, never put into the page as HTML. */
import { type Arc, BLUE, dark, deep, type Flow, type Line, type Scene, TW, tint, Z } from "./marks.ts";

export const esc = (s: string | number) =>
  String(s).replace(/[&<>"]/g, c => (c === "&" ? "&amp;" : c === "<" ? "&lt;" : c === ">" ? "&gt;" : "&quot;"));

/** Puts a piece of SVG made here (every value escaped) into an element. */
export function draw(el: Element, markup: string) {
  const doc = new DOMParser().parseFromString(
    markup.includes("xmlns=") ? markup : markup.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"'),
    "image/svg+xml"
  );
  el.replaceChildren(document.importNode(doc.documentElement, true));
}

const mix = (a: number, b: number, q: number) => a + (b - a) * q;
const byKey = <T extends { k: string }>(l: T[] | undefined) => new Map((l ?? []).map(m => [m.k, m]));

const curve = (xs: number[], ys: number[]) => {
  let d = `${Z(xs[0])},${Z(ys[0])}`;
  for (let i = 1; i < xs.length; i++) {
    const m = (xs[i] + xs[i - 1]) / 2;
    d += `C${Z(m)},${Z(ys[i - 1])} ${Z(m)},${Z(ys[i])} ${Z(xs[i])},${Z(ys[i])}`;
  }
  return d;
};
function band(g: Pick<Flow, "x" | "t" | "b">) {
  const xs: number[] = [],
    T: number[] = [],
    B: number[] = [];
  g.x.forEach(([x, w], k) => {
    const c = Math.min(44, w * 0.42),
      a = x,
      z = k === g.x.length - 1 ? x + w : x + w - c;
    xs.push(a + (k ? 0.01 : 0), z);
    T.push(g.t[k], g.t[k]);
    B.push(g.b[k], g.b[k]);
  });
  return `M${curve(xs, T)}L${curve([...xs].reverse(), [...B].reverse())}Z`;
}
/* a rounded line that never goes above or below the real points */
function lin(p: number[][], smooth: boolean) {
  const j = (v: number[]) => `${Z(v[0])},${Z(v[1])}`;
  if (!smooth || p.length < 3) return p.map(j).join("L");
  const n = p.length,
    d: number[] = [],
    t: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0] || 1));
  t[0] = d[0];
  t[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) t[i] = d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
  let o = j(p[0]);
  for (let i = 0; i < n - 1; i++) {
    const h = (p[i + 1][0] - p[i][0]) / 3;
    o += `C${Z(p[i][0] + h)},${Z(p[i][1] + t[i] * h)} ${Z(p[i + 1][0] - h)},${Z(p[i + 1][1] - t[i + 1] * h)} ${j(p[i + 1])}`;
  }
  return o;
}
/* a block with its own round corners */
function block(x: number, y: number, w: number, h: number, r: number, c: (boolean | number)[]) {
  r = Math.min(r, w / 2, h / ((c[0] && c[3]) || (c[1] && c[2]) ? 2 : 1));
  const [a, b, d, e] = c.map(v => (v ? r : Math.min(1, r)));
  return `M${Z(x + a)},${Z(y)}H${Z(x + w - b)}Q${Z(x + w)},${Z(y)} ${Z(x + w)},${Z(y + b)}V${Z(y + h - d)}Q${Z(x + w)},${Z(y + h)} ${Z(x + w - d)},${Z(y + h)}H${Z(x + e)}Q${Z(x)},${Z(y + h)} ${Z(x)},${Z(y + h - e)}V${Z(y + a)}Q${Z(x)},${Z(y)} ${Z(x + a)},${Z(y)}Z`;
}
/* a part of a ring with round corners */
function sector(r: Arc, a: number, b: number) {
  const P = (R: number, t: number) => `${(r.cx + R * Math.cos(t)).toFixed(2)},${(r.cy + R * Math.sin(t)).toFixed(2)}`,
    k = b - a > 6.2 ? 0 : Math.min((r.ro - r.ri) * 0.3, 6, (b - a) * r.ri * 0.45),
    o = k / r.ro,
    i = k / r.ri,
    f = b - a - 2 * o > Math.PI ? 1 : 0,
    g = b - a - 2 * i > Math.PI ? 1 : 0;
  return `M${P(r.ro, a + o)}A${r.ro},${r.ro} 0 ${f} 1 ${P(r.ro, b - o)}Q${P(r.ro, b)} ${P(r.ro - k, b)}L${P(r.ri + k, b)}Q${P(r.ri, b)} ${P(r.ri, b - i)}A${r.ri},${r.ri} 0 ${g} 0 ${P(r.ri, a + i)}Q${P(r.ri, a)} ${P(r.ri + k, a)}L${P(r.ro - k, a)}Q${P(r.ro, a)} ${P(r.ro, a + o)}Z`;
}

/** `q` runs from 0 (the scene before, `a`) to 1 (the scene wanted, `b`). */
export function svg(a: Scene | null, b: Scene, q: number): string {
  const pR = byKey(a?.R),
    pT = byKey(a?.T),
    pA = byKey(a?.A),
    pP = byKey(a?.P),
    pL = byKey(a?.L),
    pF = byKey(a?.F),
    pD = byKey(a?.D),
    nk = new Set(b.R.map(r => r.k)),
    d = q < 1,
    id = b.id,
    defs = new Map<string, string>(),
    N = Math.max(1, b.q.xs.length);
  /* light from above: each colour runs from a lighter tone to a deeper one */
  const ink = (f: string, dir: "v" | "h" | "d") => {
    if (f[0] !== "#") return f;
    const k = `${id}${dir}${f.slice(1)}`;
    if (!defs.has(k))
      defs.set(
        k,
        `<linearGradient id="${k}" ${dir === "v" ? 'x2="0" y2="1"' : dir === "d" ? 'x2="1" y2="1"' : ""}>${dir === "h" ? `<stop stop-color="${tint(f, 0.34)}"/><stop offset="1" stop-color="${f}"/>` : `<stop stop-color="${tint(f, 0.2)}"/><stop offset=".55" stop-color="${f}"/><stop offset="1" stop-color="${deep(f, 0.14)}"/>`}</linearGradient>`
      );
    return `url(#${k})`;
  };
  let s = "";
  b.B.forEach(r => {
    const o = q < 1 ? Math.min(1, q) : 1,
      c = r.c || BLUE,
      k = id + r.f;
    if (r.f === "dots")
      defs.set(
        k,
        `<pattern id="${k}" width="4.8" height="4.8" patternUnits="userSpaceOnUse" patternTransform="translate(${Z(r.x)} 0)"><circle cx="2.4" cy="2.4" r=".95" fill="${c}"/></pattern><linearGradient id="${k}f" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity=".12"/></linearGradient><mask id="${k}m"><rect x="${Z(r.x)}" y="${Z(r.y)}" width="${r.w}" height="${Z(r.h)}" fill="url(#${k}f)"/></mask>`
      );
    else
      defs.set(
        k,
        `<linearGradient id="${k}" x2="0" y2="1"><stop stop-color="${BLUE}" stop-opacity="${r.f === "glow" ? 0 : 0.02}"/><stop offset="1" stop-color="${BLUE}" stop-opacity="${r.f === "glow" ? 0.1 : 0.075}"/></linearGradient>`
      );
    s += `<rect x="${Z(r.x)}" y="${Z(r.y)}" width="${Z(r.w)}" height="${Z(Math.max(0, r.h))}" rx="${r.r}" fill="url(#${k})"${r.f === "dots" ? ` mask="url(#${k}m)"` : ""} opacity="${o.toFixed(2)}"/>`;
  });
  s += b.G.map(
    g => `<line x1="${Z(g.x1)}" x2="${Z(g.x2)}" y1="${Z(g.y)}" y2="${Z(g.y)}" class="${g.z ? "z" : ""}"/>`
  ).join("");
  if (b.cross) s += `<line class="cr" y1="4" y2="${Z(b.cross)}" x1="-9" x2="-9"/>`;
  b.D.forEach(r => {
    const o = pD.get(r.k),
      p = r.p.map((v, i) => mix(o ? o.p[i] : b.h - 24, v, q)),
      x1 = Z(r.x1),
      x2 = Z(r.x2),
      m = Z((r.x1 + r.x2) / 2),
      k = `${id}r${r.f.slice(1)}`;
    defs.set(
      k,
      `<linearGradient id="${k}"><stop stop-color="${r.f}" stop-opacity=".3"/><stop offset="1" stop-color="${r.f}" stop-opacity=".1"/></linearGradient>`
    );
    s += `<path data-t="${esc(r.t)}" class="rb" d="M${x1},${Z(p[0])}C${m},${Z(p[0])} ${m},${Z(p[1])} ${x2},${Z(p[1])}V${Z(p[3])}C${m},${Z(p[3])} ${m},${Z(p[2])} ${x1},${Z(p[2])}Z" fill="url(#${k})"/>`;
  });
  if (d && a)
    a.R.forEach(r => {
      if (!nk.has(r.k))
        s += `<rect x="${Z(r.x)}" y="${Z(r.y)}" width="${Z(r.w)}" height="${Z(r.h)}" rx="${r.r}" fill="${r.f}" opacity="${Math.max(0, 1 - q * 2.2)}"/>`;
    });
  b.R.forEach(r => {
    /* a new mark starts a little after its neighbour on the left */
    const had = pR.get(r.k),
      lag = had ? 0 : (r.i / N) * 0.32,
      u = d ? Math.max(0, (q - lag) / (1 - lag)) : 1,
      o =
        had ||
        (r.e === "y"
          ? r.drop
            ? { x: r.x, y: r.y - 16, w: r.w, h: r.h }
            : { x: r.x, y: r.y + r.h, w: r.w, h: 0 }
          : r.e === "x"
            ? { x: r.x, y: r.y, w: 0, h: r.h }
            : r),
      x = mix(o.x, r.x, u),
      y = mix(o.y, r.y, u),
      w = Math.max(0, mix(o.w, r.w, u)),
      h = Math.max(0, mix(o.h, r.h, u)),
      fill = r.flat ? r.f : ink(r.f, b.th ? "v" : r.e === "x" && (r.cap || r.k[0] === "m") ? "h" : "v"),
      at = `data-t="${esc(r.t)}"${r.bg || r.key ? "" : ` data-m="${r.i}"`} fill="${fill}"${!had && d && r.drop ? ` opacity="${Math.min(1, u * 1.5).toFixed(2)}"` : ""}`;
    s += r.cr
      ? `<path ${at} d="${block(x, y, w, h, r.r, r.cr)}"/>`
      : `<rect ${at} x="${Z(x)}" y="${Z(y)}" width="${Z(w)}" height="${Z(h)}" rx="${Z(Math.max(0, Math.min(r.r, w / 2, h / 2)))}"/>`;
    if (r.cap && w > 12)
      s += `<rect data-m="${r.i}" data-t="${esc(r.t)}" x="${Z(x + w - r.h * 0.5 - 1)}" y="${Z(y + h * 0.25)}" width="${Z(h * 0.5)}" height="${Z(h * 0.5)}" rx="${Z(h * 0.25)}" fill="#fff" opacity=".92"/>`;
  });
  b.F.forEach((f, i) => {
    const o = pF.get(f.k),
      mid = b.h / 2,
      g = (v: number[], was: number[] | undefined) => v.map((x, z) => mix(was?.[z] ?? mid, x, q));
    defs.set(
      `${id}f${i}`,
      `<linearGradient id="${id}f${i}"><stop stop-color="${tint(f.f, 0.2)}"/><stop offset="1" stop-color="${f.f}"/></linearGradient>`
    );
    s += `<path data-t="${esc(f.tk)}" data-band="${esc(f.k)}" class="bd" d="${band({ x: f.x, t: g(f.t, o?.t), b: g(f.b, o?.b) })}" fill="url(#${id}f${i})"/>`;
  });
  /* lines: the fills first, the strokes over them */
  const lines = b.L.map(l => {
    const o: Line | undefined = pL.get(l.k),
      ok = !!o && o.p.length === l.p.length,
      mv = (n: number[][], c: number[][] | null | undefined) =>
        n.map((v, z) => (ok && c ? [mix(c[z][0], v[0], q), mix(c[z][1], v[1], q)] : v));
    return { ...l, ok, P: mv(l.p, o?.p), Q: l.b ? mv(l.b, o?.b) : null };
  });
  const clip = (ok: boolean) => (ok ? "" : `clip-path="url(#${id}c)"`);
  lines.forEach((l, i) => {
    if (!l.Q) return;
    const k = `${id}l${i}`,
      [u, v] = l.fill === 2 ? [0.92, 0.62] : l.fill === 1 ? [0.36, 0.03] : [0.17, 0];
    defs.set(
      k,
      `<linearGradient id="${k}" x2="0" y2="1"><stop stop-color="${l.f}" stop-opacity="${u}"/><stop offset="1" stop-color="${l.f}" stop-opacity="${v}"/></linearGradient>`
    );
    s += `<path data-t="${esc(l.t)}" ${clip(l.ok)} d="M${lin(l.P, l.s)}L${lin([...l.Q].reverse(), l.s)}Z" fill="url(#${k})"${l.fill === 2 ? ' stroke="#fff" stroke-width="1.5"' : ""}/>`;
  });
  lines.forEach(l => {
    if (l.fill === 2) return;
    const e = l.P[l.P.length - 1];
    s += `<g data-t="${esc(l.t)}" ${clip(l.ok)}><path d="M${lin(l.P, l.s)}" fill="none" stroke="${l.f}" stroke-width="${b.th ? 1.8 : l.d ? 1.6 : 2.4}" stroke-linecap="round" stroke-linejoin="round" ${l.d ? 'stroke-dasharray="1 5"' : ""}/>${
      b.th || l.d
        ? ""
        : `${l.P.slice(0, -1)
            .map(
              (v, z) =>
                `<circle data-z="${z}" class="kn" cx="${Z(v[0])}" cy="${Z(v[1])}" r="3" fill="#fff" stroke="${l.f}" stroke-width="1.8"/>`
            )
            .join(
              ""
            )}<circle cx="${Z(e[0])}" cy="${Z(e[1])}" r="9" fill="${l.f}" opacity=".16"/><circle data-z="${l.P.length - 1}" class="kn" cx="${Z(e[0])}" cy="${Z(e[1])}" r="4.8" fill="${l.f}" stroke="#fff" stroke-width="2"/>`
    }</g>`;
  });
  if (b.avg) s += `<line class="av" x1="${b.avg.x}" x2="${b.avg.w}" y1="${Z(b.avg.y)}" y2="${Z(b.avg.y)}"/>`;
  b.P.forEach(r => {
    const o = pP.get(r.k),
      x = Z(mix(o?.cx ?? r.cx, r.cx, q)),
      y = Z(mix(o?.cy ?? b.h - 20, r.cy, q)),
      p = r.k.split(" ");
    s += `<g data-t="${esc(r.t)}" data-person="${b.th ? "" : esc(r.k)}" class="pt">${b.th ? "" : `<path class="gd" d="M${r.lx},${y}H${x}V${Z(r.base)}"/>`}<g transform="translate(${x},${y})"><circle r="${Z(r.r)}" fill="${ink(r.f, "v")}" stroke="#fff" stroke-width="${b.th ? 1 : 2}"/>${b.th || r.r < 8.5 ? "" : `<text class="pi" y="3.3" text-anchor="middle" style="font-size:${r.r < 11 ? 8 : 9.5}px;fill:${dark(r.f) ? "#fff" : "#14204a"}">${esc(p[0][0] + (p.length > 1 ? p[p.length - 1][0] : ""))}</text>`}</g></g>`;
  });
  b.A.forEach(r => {
    const o = pA.get(r.k),
      e = o ?? { a: -Math.PI / 2, b: -Math.PI / 2 + 0.05 },
      from = mix(e.a, r.a, q);
    s += `<path data-t="${esc(r.t)}" data-i="${r.i}" data-m="${r.i}" class="ar" style="transform-origin:${Z(r.cx)}px ${Z(r.cy)}px" d="${sector(r, from, Math.max(from + 0.04, Math.min(mix(e.b, r.b, q), from + Math.PI * 2 - 0.002)))}" fill="${ink(r.f, "d")}"/>`;
  });
  if (b.goal) s += `<line class="gl" x1="${b.goal.x}" x2="${b.goal.w}" y1="${Z(b.goal.y)}" y2="${Z(b.goal.y)}"/>`;
  if (b.gx) s += `<line class="gl" x1="${Z(b.gx.x)}" x2="${Z(b.gx.x)}" y1="${b.gx.y}" y2="${Z(b.gx.h)}"/>`;
  b.T.forEach(t => {
    const o = pT.get(t.k),
      x = o ? mix(o.x, t.x, q) : t.x,
      y = o ? mix(o.y, t.y, q) : t.y,
      op = !o && d ? ` opacity="${Math.max(0, q * 1.6 - 0.6).toFixed(2)}"` : "";
    if (t.c === "pill") {
      const w = TW(t.s) + 15;
      s += `<rect class="pb" x="${Z(x - w / 2)}" y="${Z(y - 13.5)}" width="${Z(w)}" height="19" rx="9.5"${op}/>`;
    }
    s += `<text class="${t.c}" x="${Z(x)}" y="${Z(y)}" text-anchor="${t.a}"${op}>${esc(t.s)}</text>`;
  });
  if (!d)
    s += b.H.map(
      r =>
        `<rect class="ht" data-hx="${r.i}" x="${Z(r.x)}" y="${Z(r.y)}" width="${Z(Math.max(0, r.w))}" height="${Z(Math.max(0, r.h))}" rx="8"/>`
    ).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" class="pl" width="${b.w}" height="${b.h}" viewBox="0 0 ${b.w} ${b.h}" aria-hidden="true"><defs>${[...defs.values()].join("")}<clipPath id="${id}c"><rect x="-12" y="-20" width="${Math.max(0, (b.w + 24) * q)}" height="${b.h + 40}"/></clipPath></defs>${s}</svg>`;
}
