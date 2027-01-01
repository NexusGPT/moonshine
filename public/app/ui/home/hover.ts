/* The card that follows the pointer over a chart, the mark it points at kept bright, and the marks of the same client,
   need or stage lit up together on the whole page. */

import { yearsSaid } from "../years-said.ts";
import { share } from "./marks.ts";
import { drawn } from "./paint.ts";
import { fmt } from "./query.ts";

let card: HTMLElement | null = null;
let said = "";
let lit = "";
let on: Element | null = null;

function link(t: string) {
  if (t === lit) return;
  lit = t;
  const want = t
    .split("|")
    .filter(Boolean)
    .map(x => [x.slice(0, x.indexOf(":")), x]);
  document.querySelectorAll(".o01hm-all [data-t]").forEach(e => {
    const own = e.getAttribute("data-t") ?? "",
      mine = own.split("|");
    const about = want.filter(([d]) => own.includes(`${d}:`));
    e.classList.toggle("dm", !!about.length && !about.every(([, w]) => mine.includes(w)));
  });
}
function focus(el: Element, i: number | null) {
  el.querySelectorAll("[data-m]").forEach(e => {
    e.classList.toggle("bk", i != null && e.getAttribute("data-m") !== String(i));
  });
}

type Line = { c?: string; k: string; v: string; dn?: boolean };
function show(title: string, lines: Line[], foot: Line[], x: number, y: number) {
  if (!card) {
    card = document.createElement("div");
    card.className = "o01hm-hover";
    document.body.append(card);
  }
  const key = JSON.stringify([title, lines, foot]);
  if (said !== key) {
    said = key;
    const make = (tag: string, text = "", cls = "") => {
      const e = document.createElement(tag);
      e.textContent = text;
      if (cls) e.className = cls;
      return e;
    };
    const row = (l: Line) => {
      const p = make("p");
      if (l.c) {
        const dot = make("i");
        dot.style.background = l.c;
        p.append(dot);
      }
      p.append(l.k, make("b", l.v, l.dn ? "dn" : ""));
      return p;
    };
    const parts = [make("h4", title), ...lines.map(row)];
    if (foot.length) {
      const f = make("div", "", "t");
      f.append(...foot.map(row));
      parts.push(f);
    }
    card.replaceChildren(...parts);
  }
  const W = card.offsetWidth,
    H = card.offsetHeight;
  card.style.left = `${Math.max(8, x + 18 + W > innerWidth - 8 ? x - W - 18 : x + 18)}px`;
  card.style.top = `${Math.max(8, Math.min(innerHeight - H - 8, y - H / 2))}px`;
}

export function leave(el?: Element) {
  card?.remove();
  card = null;
  said = "";
  link("");
  const was = el ?? on;
  if (was) {
    focus(was, null);
    was.querySelectorAll(".cr").forEach(c => {
      c.setAttribute("style", "opacity:0");
    });
    was.querySelectorAll(".kn.on").forEach(c => {
      c.classList.remove("on");
    });
  }
  on = null;
}

export function hover(el: Element, e: PointerEvent) {
  const s = drawn.get(el)?.scene,
    t = e.target instanceof Element ? e.target : null;
  if (!s || !t || document.querySelector(".o01hm-composer .o01hm-drag")) return leave(el);
  if (on && on !== el) leave();
  const q = s.q,
    dot = t.closest(".pt"),
    bd = t.closest(".bd"),
    hit = t.closest("[data-hx],[data-i].ar");
  if (dot) {
    const p = s.P.find(a => a.k === dot.getAttribute("data-person"));
    if (!p) return;
    link(p.t);
    return show(
      p.k,
      [
        { k: "Score", v: String(p.score) },
        ...(yearsSaid(p.years) ? [{ k: "Experience", v: yearsSaid(p.years) }] : []),
        { k: "Place", v: p.place }
      ],
      [],
      e.clientX,
      e.clientY
    );
  }
  if (s.k === "flow") {
    /* the bands: the stage under the pointer */
    const r = el.getBoundingClientRect(),
      n = q.xs.length,
      k = Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n)));
    link(bd?.getAttribute("data-t") ?? "");
    on = el;
    const lines = q.cs.flatMap((c, j) => (q.c && q.V[k][j] ? [{ c: c.col, k: c.n, v: String(q.V[k][j]) }] : []));
    const foot: Line[] = [{ k: k ? "Did not come" : "Start", v: k ? String(q.W[k - 1] - q.W[k]) : "" }];
    if (k < n - 1) foot.push({ k: "Further on", v: String(q.W[k + 1]) });
    return show(`${q.xs[k].v}: ${q.W[k]} people`, lines, foot, e.clientX, e.clientY);
  }
  if (bd) return link(bd.getAttribute("data-t") ?? "");
  if (!hit) return leave(el);
  const i = Number(hit.getAttribute("data-hx") ?? hit.getAttribute("data-i")),
    x = q.xs[i];
  if (!x) return;
  on = el;
  link(q.by === "week" ? "" : `${q.by}:${x.v}`);
  focus(el, i);
  const cross = el.querySelector(".cr"),
    line = s.L[s.L.length - 1];
  if (cross && line) {
    const k = [...el.querySelectorAll(".ht")].indexOf(hit),
      p = line.p[k];
    if (p) {
      cross.setAttribute("x1", String(p[0]));
      cross.setAttribute("x2", String(p[0]));
      cross.setAttribute("style", "opacity:1");
      el.querySelectorAll(".kn").forEach(n => {
        n.classList.toggle("on", n.getAttribute("data-z") === String(k));
      });
    }
  }
  const unit = q.m.unit === " days" || q.m.unit === " years" ? q.m.unit : "",
    rows: Line[] = q.c
      ? q.cs.flatMap((c, j) => (q.V[i][j] ? [{ c: c.col, k: c.n, v: fmt(q.m, q.V[i][j]) }] : [])).reverse()
      : [];
  rows.push({ k: q.m.n, v: fmt(q.m, q.W[i]) + unit });
  const all = q.W.reduce((a, v) => a + v, 0),
    up = q.W[i] - q.W[i - 1];
  const foot: Line[] =
    s.k === "steps" && i
      ? [{ k: "Did not go on", v: String(q.W[i - 1] - q.W[i]) }]
      : q.by === "week" && i
        ? [
            { k: "Week before", v: String(q.W[i - 1]) },
            { k: "Change", v: `${up > 0 ? "+" : ""}${up}`, dn: up < 0 }
          ]
        : q.m.add && q.by !== "week" && q.xs.length > 1
          ? [{ k: `Share of ${all}`, v: share(q.W[i], all) || "0%" }]
          : [];
  show(x.n, rows, foot, e.clientX, e.clientY);
}
