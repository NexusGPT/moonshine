/* A move from one state of the page to the next.

   travel(change): what carries the same view-transition-name before and after travels from the one place to the other; "sqm"
   and "sqn" are a sequence's map and its steps.
   travel(change, "down" | "up"): a move from page to page. No picture is taken of the page left: it is gone the moment the new
   one is drawn, and the new one comes 6 px from the side of its entry in the menu, out of white. Never two pages at once, and
   the menu, the demo line and a press stay live. `change` must draw at once (flushSync, or K.redraw). */

export const still = () =>
  document.visibilityState !== "visible" ||
  document.documentElement.classList.contains("still") ||
  matchMedia("(prefers-reduced-motion: reduce)").matches;

export function travel(change: () => void, page?: "down" | "up") {
  if (page) {
    change();
    if (!still())
      document.getElementById("view")?.animate([{ opacity: 0.35, translate: `0 ${page === "up" ? -6 : 6}px` }, {}], {
        duration: 140,
        easing: "cubic-bezier(0.1, 0.9, 0.2, 1)"
      });
    return;
  }
  if (!document.startViewTransition || still()) return change();
  const t = document.startViewTransition(change);
  /* a second move before the end of the first skips it: nothing to report */
  for (const p of [t.ready, t.finished]) p.catch(() => {});
}
