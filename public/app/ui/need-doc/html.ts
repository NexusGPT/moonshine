export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const REDUCED = () =>
  !!(typeof window.matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
/* true when the person is typing in the event's target */
export const typing = (e: Event) => {
  const t = e.target;
  return t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
};
export const isMediaLink = (l: string | null | undefined) =>
  /\.(mp3|wav|m4a|ogg|aac|mp4|webm|mov)(\?|#|$)/i.test(l || "") || /^blob:/.test(l || "");
