/* How the Inbox moves. A conversation that is chosen: its messages come 8 px from the side it lies on in the list, while the
   head changes in place and the box stands still. A line that leaves the list: it goes, and the others close the gap. Every
   movement starts from what is on screen and a newer one takes over. Reduced motion: none. */
import { type RefObject, useLayoutEffect, useRef } from "react";

const still = () =>
  document.visibilityState !== "visible" ||
  document.documentElement.classList.contains("still") ||
  matchMedia("(prefers-reduced-motion: reduce)").matches;

const run = (el: Element, from: Keyframe, ms: number, delay = 0) => {
  for (const a of el.getAnimations()) a.cancel();
  return el.animate([from, { opacity: 1, translate: "0 0" }], {
    duration: ms,
    delay,
    fill: "backwards",
    easing: "cubic-bezier(0.1, 0.9, 0.2, 1)"
  });
};

/** The content of `box` belongs to `key`: when it changes, the new one comes from below or from above, as `way` says (1 = it
    lies further down the list). Never from nothing, so no frame is blank. */
export function useCross(box: RefObject<HTMLElement | null>, key: string, way: () => number) {
  const was = useRef(key);
  useLayoutEffect(() => {
    if (was.current === key) return;
    was.current = key;
    if (box.current && !still()) run(box.current, { opacity: 0.3, translate: `0 ${8 * way()}px` }, 160);
  });
}

type Line = { el: HTMLElement; top: number; left: number; width: number };

/** The lines of a list, named by `entry`, move from where they were: one that left fades out where it stood, the others
    close up, one that came back grows in. `view` changes when the list is another list (a tab, a filter): then it crosses. */
export function useLines(box: RefObject<HTMLElement | null>, entry: string, view: string) {
  const last = useRef<{ view: string; lines: Map<string, Line> } | null>(null);
  useLayoutEffect(() => {
    const list = box.current;
    if (!list) return;
    const frame = list.getBoundingClientRect(),
      lines = new Map<string, Line>();
    for (const el of list.querySelectorAll<HTMLElement>(`[${entry}]`)) {
      const at = el.getBoundingClientRect();
      lines.set(el.getAttribute(entry) ?? "", {
        el,
        top: at.top - frame.top + list.scrollTop,
        left: at.left - frame.left,
        width: at.width
      });
    }
    const was = last.current;
    last.current = { view, lines };
    if (!was || still()) return;
    if (was.view !== view) {
      run(list, { opacity: 0.3, translate: "0 8px" }, 160);
      return;
    }
    const gone = [...was.lines].filter(([id]) => !lines.has(id)),
      came = [...lines.keys()].filter(id => !was.lines.has(id));
    if (!gone.length && !came.length) return;
    const seen = (top: number) => top - list.scrollTop < list.clientHeight + 80 && top - list.scrollTop > -80;
    for (const [id, line] of lines) {
      /* what a line holds moves, never the line itself: the chosen one's ground is measured from the line (glide.ts) */
      const before = was.lines.get(id),
        inside = line.el.firstElementChild;
      if (!inside) continue;
      const move = !before
        ? run(inside, { opacity: 0, translate: "-16px 0" }, 220)
        : before.top !== line.top && (seen(before.top) || seen(line.top))
          ? run(inside, { opacity: 1, translate: `0 ${before.top - line.top}px` }, 200, 60)
          : null;
      if (!move) continue;
      line.el.classList.add("moving");
      move.finished.then(
        () => line.el.classList.remove("moving"),
        () => {}
      );
    }
    /* what left is drawn once more where it stood, and fades */
    for (const [, line] of gone) {
      if (!seen(line.top)) continue;
      const ghost = line.el.cloneNode(true);
      if (!(ghost instanceof HTMLElement)) continue;
      ghost.removeAttribute(entry);
      ghost.setAttribute("aria-hidden", "true");
      ghost.inert = true;
      Object.assign(ghost.style, {
        position: "absolute",
        top: `${line.top}px`,
        left: `${line.left}px`,
        width: `${line.width}px`,
        pointerEvents: "none"
      });
      list.append(ghost);
      ghost
        .animate([{ opacity: 1 }, { opacity: 0, translate: "-24px 0" }], {
          duration: 110,
          fill: "forwards",
          easing: "ease-out"
        })
        .finished.finally(() => ghost.remove());
    }
  });
}
