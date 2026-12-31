/* Where a popup stands: under its button, its left edge on the button's; above when there is no room below; moved in from any
   edge of the window it would cross. */
export type Box = { left: number; top: number; right: number; bottom: number };

export function place(by: Box, size: { width: number; height: number }, win: { width: number; height: number }) {
  const gap = 6,
    edge = 8,
    below = win.height - by.bottom - gap - edge,
    above = by.top - gap - edge,
    up = size.height > below && above > below,
    height = Math.min(size.height, Math.max(up ? above : below, 0)),
    width = Math.min(size.width, win.width - 2 * edge),
    left = Math.min(
      Math.max(by.left + width > win.width - edge ? by.right - width : by.left, edge),
      win.width - edge - width
    );
  return { left, top: up ? by.top - gap - height : by.bottom + gap, maxHeight: height, up };
}

/** A time as typed ("9", "930", "14:05") read as "HH:MM" of 24 hours; "" for what is none. */
export function readTime(text: string) {
  const m = /^\s*(\d{1,2})[:.h ]?(\d{2})?\s*$/.exec(text),
    h = Number(m?.[1]),
    min = Number(m?.[2] ?? 0);
  return m && h < 24 && min < 60 ? `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}` : "";
}
