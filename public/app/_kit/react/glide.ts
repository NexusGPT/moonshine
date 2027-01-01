/* One marker that glides between the entries of a list, instead of a ground on each entry: the chosen one (240 ms, fast off the
   mark, a soft landing, a touch longer in the direction of travel) and, under the pointer, a second one (120 ms, CSS). The list
   is `position: relative` and holds the two spans before its entries (glide.css). */
import { useLayoutEffect, useRef, type RefObject } from "react";
import "./glide.css";
import { still } from "./travel.ts";

type Spot = { x: number; y: number; w: number; h: number };

/* where an entry stands in the list, however deep it is in it */
function spot(box: HTMLElement, el: HTMLElement): Spot {
  const a = el.getBoundingClientRect(),
    b = box.getBoundingClientRect();
  return {
    x: a.left - b.left - box.clientLeft + box.scrollLeft,
    y: a.top - b.top - box.clientTop + box.scrollTop,
    w: a.width,
    h: a.height
  };
}
const set = (m: HTMLElement, s: Spot) => {
  m.style.width = `${s.w}px`;
  m.style.height = `${s.h}px`;
  m.style.translate = `${s.x}px ${s.y}px`;
};
const frame = (s: Spot, more = {}) => ({
  width: `${s.w}px`,
  height: `${s.h}px`,
  translate: `${s.x}px ${s.y}px`,
  ...more
});

export function useGlide(box: RefObject<HTMLElement | null>, chosen: string, entry: string, key: string) {
  const mark = useRef<HTMLSpanElement>(null),
    under = useRef<HTMLSpanElement>(null),
    last = useRef<{ key: string; at: Spot } | null>(null),
    /* the entry the pointer's ground lies on */
    pointed = useRef<HTMLElement | null>(null);
  /* every draw: the entries may have moved (a folded menu, a count that came) */
  useLayoutEffect(() => {
    const list = box.current,
      m = mark.current;
    if (!list || !m) return;
    const place = () => {
      const on = list.querySelector<HTMLElement>(chosen);
      if (!on?.offsetWidth) {
        m.style.opacity = "0";
        last.current = null;
        return;
      }
      /* the two grounds never lie on each other: the pointer's goes as the chosen one arrives */
      if (pointed.current === on && under.current) under.current.style.opacity = "0";
      const to = spot(list, on),
        was = last.current;
      m.style.opacity = "1";
      if (was && was.key !== on.getAttribute(key) && !still()) {
        /* from where it is seen now, so a second press takes over in mid-flight */
        const from = m.getAnimations().length ? spot(list, m) : was.at,
          dx = to.x - from.x,
          dy = to.y - from.y,
          long = Math.abs(dy) > Math.abs(dx) ? "1 1.12" : "1.1 1",
          way = { x: from.x + dx * 0.6, y: from.y + dy * 0.6, w: to.w, h: to.h };
        for (const a of m.getAnimations()) a.cancel();
        m.animate(
          [frame(from, { scale: "1 1" }), frame(way, { scale: long, offset: 0.3 }), frame(to, { scale: "1 1" })],
          {
            duration: 180,
            easing: "cubic-bezier(0.25, 0.8, 0.25, 1)"
          }
        );
      }
      set(m, to);
      last.current = { key: on.getAttribute(key) ?? "", at: to };
    };
    /* the observer's first call comes after the page's own layout and before it is shown: reading here costs no second one */
    const seen = new ResizeObserver(place);
    seen.observe(list);
    return () => seen.disconnect();
  });
  useLayoutEffect(() => {
    const list = box.current,
      u = under.current;
    if (!list || !u) return;
    const over = (e: PointerEvent) => {
      const at = e.target instanceof Element ? e.target.closest<HTMLElement>(entry) : null;
      if (!at || !list.contains(at) || e.pointerType === "touch") return;
      pointed.current = at;
      if (at.matches(chosen)) {
        u.style.opacity = "0";
        return;
      }
      /* coming in from outside, it appears where the pointer is; between entries it glides */
      const fresh = u.style.opacity !== "1";
      u.style.transitionProperty = fresh ? "opacity" : "";
      set(u, spot(list, at));
      u.style.opacity = "1";
    };
    const off = () => (u.style.opacity = "0");
    list.addEventListener("pointerover", over);
    list.addEventListener("pointerleave", off);
    return () => {
      list.removeEventListener("pointerover", over);
      list.removeEventListener("pointerleave", off);
    };
  });
  return { mark, under };
}
