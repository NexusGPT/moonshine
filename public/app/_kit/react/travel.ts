/* A move from one state of the page to the next, drawn as one movement: what carries the same view-transition-name before and
   after travels from the one place to the other. The menu has the name "menu" and stands still; "sqm" and "sqn" are a
   sequence's map and its steps. `change` must draw at once (flushSync, or K.redraw). */
export function travel(change: () => void) {
  if (
    !document.startViewTransition ||
    document.visibilityState !== "visible" ||
    document.documentElement.classList.contains("still") ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return change();
  const t = document.startViewTransition(change);
  /* a second move before the end of the first skips it: nothing to report */
  for (const p of [t.ready, t.finished]) p.catch(() => {});
}
