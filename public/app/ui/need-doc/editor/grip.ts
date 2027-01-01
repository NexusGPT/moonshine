/* The grip at the left of a block: a click opens its menu (turn into, move, duplicate, delete), a drag moves it. */
import type { DocBlock } from "../types.ts";
import { ancestor, BM, clamp, closest, el$, esc, hold, ic, TURN, uid } from "./helpers.ts";
import { type Ed, FIXED, TEXTT } from "./types.ts";

export function grip(E: Ed) {
  const { d, list, on, touch, byId, bRows, sync, idx, rows, focusBlock, after, turn, del } = E;
  let bm: { el: HTMLElement; id: string; t0: number } | null = null;
  /* ----- the grip: a click opens the block menu, a drag moves the block ----- */
  on(list, "pointerdown", e => {
    const g = closest(e, "[data-ned-grip]");
    if (!g || e.button !== 0) return;
    const row = ancestor(g, ".ned-b");
    beginDrag(e, row, g);
  });
  function closeBm() {
    if (bm) {
      bm.el.remove();
      bm = null;
    }
  }
  function openBm(row: HTMLElement, g: HTMLElement) {
    closeBm();
    const b = byId(row.dataset.id);
    if (!b) return;
    const fixed = !!FIXED[b.t];
    const el = el$(
      `<div class="ned-bm" role="menu"><div class="ned-bs"><button class="ned-bi" data-a="turn" ${fixed || !TEXTT[b.t] ? "disabled" : ""}><span class="g">${ic("sliders")}</span>Turn into<span class="sp"></span>${ic("chr")}</button><div class="ned-bt" hidden>${TURN.map(s => `<button class="ned-bi" data-a="to" data-k="${s.k}"><span class="g">${esc(s.g)}</span>${esc(s.l)}</button>`).join("")}</div></div>${BM.map(([a, l, i]) => `<button class="ned-bi${a === "del" ? " bad" : ""}" data-a="${a}" ${(a === "del" || a === "dup") && fixed ? 'disabled title="This part stays in the document"' : ""}><span class="g">${ic(i)}</span>${l}</button>`).join("")}</div>`
    );
    document.body.appendChild(el);
    const gr = g.getBoundingClientRect(),
      w = 196;
    el.style.left = `${clamp(gr.left, 8, innerWidth - w - 8)}px`;
    const hh = el.offsetHeight;
    el.style.top = `${gr.bottom + 6 + hh > innerHeight - 8 ? Math.max(8, gr.top - hh - 6) : gr.bottom + 6}px`;
    bm = { el, id: b.id, t0: performance.now() };
    el.addEventListener("click", e => {
      const bt = closest(e, ".ned-bi");
      if (!(bt instanceof HTMLButtonElement) || bt.disabled) return;
      const a = bt.dataset.a,
        bb = byId(b.id);
      if (a === "turn") {
        const tt = hold(el, ".ned-bt");
        tt.hidden = !tt.hidden;
        return;
      }
      if (!bb) return;
      if (a === "to") {
        turn(bb, bt.dataset.k || "");
        closeBm();
        return;
      }
      if (a === "del") {
        const i = del(bb.id);
        closeBm();
        const nb = i === undefined ? undefined : d.blocks[Math.max(0, i - 1)];
        if (nb && (TEXTT[nb.t] || nb.t === "job")) focusBlock(nb.id, "end");
        return;
      }
      if (a === "dup") {
        const c: DocBlock = JSON.parse(JSON.stringify(bb));
        c.id = uid();
        if (c.actions)
          c.actions.forEach(t => {
            t.id = uid();
          });
        after(bb.id, c);
        closeBm();
        return;
      }
      if (a === "up" || a === "down") {
        move(idx(bb.id), idx(bb.id) + (a === "up" ? -1 : 1));
        closeBm();
      }
    });
    el.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeBm();
        g.focus();
      }
    });
  }
  function move(from: number, to: number) {
    if (to < 0 || to >= d.blocks.length || from === to) return;
    const hidden = (i: number) => d.blocks[i]?.t === "crit" || d.blocks[i]?.t === "notes";
    while (to > 0 && to < d.blocks.length - 1 && hidden(to)) to += to > from ? 1 : -1;
    const [b] = d.blocks.splice(from, 1);
    d.blocks.splice(to, 0, b);
    sync(false);
    const r = rows.get(b.id);
    if (r) {
      r.classList.add("ned-land");
      r.addEventListener("animationend", () => r.classList.remove("ned-land"), { once: true });
    }
    touch();
  }
  function beginDrag(e: PointerEvent, row: HTMLElement, g: HTMLElement) {
    const x0 = e.clientX,
      y0 = e.clientY;
    let active = false,
      rects: DOMRect[],
      from: number,
      h: number,
      tgt: number,
      others: HTMLElement[],
      lineY: number,
      lrect: DOMRect;
    const items = () => bRows();
    const line = document.createElement("div");
    line.className = "ned-line";
    const mv = (ev: PointerEvent) => {
      const dy = ev.clientY - y0;
      if (!active) {
        if (Math.hypot(ev.clientX - x0, dy) < 4) return;
        active = true;
        const els = items();
        rects = els.map(n => n.getBoundingClientRect());
        from = els.indexOf(row);
        h = rects[from].height;
        others = els.filter(n => n !== row);
        lrect = list.getBoundingClientRect();
        list.classList.add("ned-dragging");
        row.classList.add("ned-lift");
        list.appendChild(line);
        E.closeMenu();
        closeBm();
        document.body.classList.add("ned-grabbing");
      }
      row.style.transform = `translateY(${dy}px)`;
      const c = rects[from].top + dy + h / 2;
      tgt = others.filter((_n, j) => {
        const r = rects[j < from ? j : j + 1];
        return r.top + r.height / 2 < c;
      }).length;
      others.forEach((n, j) => {
        const o = j < from ? j : j + 1;
        n.style.transform =
          j >= tgt && o < from ? `translateY(${h}px)` : j < tgt && o > from ? `translateY(${-h}px)` : "";
      });
      const ref =
        tgt < others.length
          ? rects[tgt < from ? tgt : tgt + 1]
          : rects[rects.length - 1 === from ? from - 1 : rects.length - 1];
      lineY = (tgt < others.length ? ref.top : ref.bottom) - lrect.top;
      if (tgt === from) lineY = rects[from].top - lrect.top;
      line.style.transform = `translateY(${lineY}px)`;
    };
    const up = (ev: PointerEvent) => {
      g.removeEventListener("pointermove", mv);
      g.removeEventListener("pointerup", up);
      g.removeEventListener("pointercancel", up);
      try {
        g.releasePointerCapture(ev.pointerId);
      } catch (_x) {
        /* released */
      }
      if (!active) {
        openBm(row, g);
        return;
      }
      const els = items();
      list.classList.remove("ned-dragging");
      document.body.classList.remove("ned-grabbing");
      line.remove();
      els.forEach(n => {
        n.style.transition = "none";
        n.style.transform = "";
      });
      row.classList.remove("ned-lift");
      void list.offsetWidth;
      els.forEach(n => {
        n.style.transition = "";
      });
      if (tgt !== from) {
        const there = others[tgt] ? idx(others[tgt].dataset.id ?? "") : d.blocks.length,
          was = idx(row.dataset.id ?? "");
        move(was, there > was ? there - 1 : there);
      }
    };
    g.setPointerCapture(e.pointerId);
    g.addEventListener("pointermove", mv);
    g.addEventListener("pointerup", up);
    g.addEventListener("pointercancel", up);
  }
  return { closeBm, bm: () => bm };
}
