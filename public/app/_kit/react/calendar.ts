/* The keys of the calendar: the arrows go a day or a week, PageUp and PageDown a month. */
const two = (n: number) => String(n).padStart(2, "0");
export const dayOf = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

const STEPS: { [key: string]: number } = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

/** the day a key moves to from `day` ("YYYY-MM-DD"); "" for a key that moves nowhere */
export function dayAfter(day: string, key: string) {
  const [y, m, d] = day.split("-").map(Number);
  if (key in STEPS) return dayOf(new Date(y, m - 1, d + STEPS[key], 12));
  if (key !== "PageUp" && key !== "PageDown") return "";
  const month = m - 1 + (key === "PageUp" ? -1 : 1),
    /* the 31st of a shorter month is its last day */
    last = new Date(y, month + 1, 0).getDate();
  return dayOf(new Date(y, month, Math.min(d, last), 12));
}
