/* Another thing is chosen in a list: what stands beside it stays and takes the new content. The words that changed cross in, a height that
   changed moves to its new size, and a line that changed its group travels there. A second choice takes over from where the first stands.
   With motion reduced nothing moves. */
import { type RefObject, useLayoutEffect, useRef } from "react";

const still = () =>
  document.visibilityState !== "visible" ||
  document.documentElement.classList.contains("still") ||
  matchMedia("(prefers-reduced-motion: reduce)").matches;

const IN = 140,
  MOVE = 160,
  EASE = "cubic-bezier(0.25, 0.8, 0.25, 1)";

/** when `id` changes, what `parts` names under the box crosses in */
export function useCross(box: RefObject<HTMLElement | null>, id: unknown, parts: string) {
  const was = useRef(id);
  useLayoutEffect(() => {
    const changed = was.current !== id;
    was.current = id;
    if (!changed || still()) return;
    for (const el of box.current?.querySelectorAll<HTMLElement>(parts) ?? []) {
      for (const a of el.getAnimations()) if (a.id === "cross") a.cancel();
      const a = el.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: IN, easing: "ease-out" });
      a.id = "cross";
    }
  });
}

/** the columns `cells` names under the box keep their places and move from their old widths to their new ones; one that is new grows */
export function useShares(box: RefObject<HTMLElement | null>, id: unknown, cells: string) {
  const last = useRef<{ id: unknown; wide: number[] }>({ id, wide: [] });
  useLayoutEffect(() => {
    const all = [...(box.current?.querySelectorAll<HTMLElement>(cells) ?? [])],
      seen = all.map(el => el.getBoundingClientRect().width);
    for (const el of all) for (const a of el.getAnimations()) if (a.id === "share") a.cancel();
    const wide = all.map(el => el.getBoundingClientRect().width),
      was = last.current;
    last.current = { id, wide };
    if (was.id === id || !was.wide.length || still()) return;
    all.forEach((el, i) => {
      /* a second choice takes over from where the column is seen now */
      const from = seen[i] !== wide[i] ? (seen[i] ?? 0) : (was.wide[i] ?? 0);
      if (Math.abs(from - (wide[i] ?? 0)) < 1) return;
      const a = el.animate(
        [
          { flex: `0 0 ${from}px`, overflow: "hidden" },
          { flex: `0 0 ${wide[i]}px`, overflow: "hidden" }
        ],
        { duration: MOVE, easing: EASE }
      );
      a.id = "share";
    });
  });
}

/** the box's height moves to its new size, from where it is seen now */
export function useHeight(box: RefObject<HTMLElement | null>) {
  const last = useRef(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const running = el.getAnimations().filter(a => a.id === "height"),
      from = running.length ? el.getBoundingClientRect().height : last.current;
    for (const a of running) a.cancel();
    const to = el.getBoundingClientRect().height;
    last.current = to;
    if (!from || Math.abs(to - from) < 1 || still()) return;
    const a = el.animate(
      [
        { height: `${from}px`, overflow: "hidden" },
        { height: `${to}px`, overflow: "hidden" }
      ],
      { duration: MOVE, easing: EASE }
    );
    a.id = "height";
  });
}

/** the lines `lines` names (each known by its `key`) travel from where they stood to where they stand now */
export function useTravelLines(box: RefObject<HTMLElement | null>, lines: string, key: string) {
  const last = useRef(new Map<string, { x: number; y: number }>());
  useLayoutEffect(() => {
    const root = box.current;
    if (!root) return;
    const at = new Map<string, { x: number; y: number }>();
    for (const el of root.querySelectorAll<HTMLElement>(lines)) {
      const id = el.getAttribute(key) ?? "",
        running = el.getAnimations().filter(a => a.id === "travel"),
        seen = running.length ? el.getBoundingClientRect() : null;
      for (const a of running) a.cancel();
      const now = el.getBoundingClientRect(),
        here = { x: now.left - root.getBoundingClientRect().left, y: now.top - root.getBoundingClientRect().top },
        was = seen
          ? { x: seen.left - root.getBoundingClientRect().left, y: seen.top - root.getBoundingClientRect().top }
          : last.current.get(id);
      at.set(id, here);
      if (!was || still() || (Math.abs(was.x - here.x) < 1 && Math.abs(was.y - here.y) < 1)) continue;
      const a = el.animate([{ translate: `${was.x - here.x}px ${was.y - here.y}px` }, { translate: "0 0" }], {
        duration: 220,
        easing: EASE
      });
      a.id = "travel";
    }
    last.current = at;
  });
}
