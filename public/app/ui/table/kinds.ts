/* The fifteen types of a column: how a value is written, read back from typed or pasted text, and said. No page here. */
import { fold } from "../fold.ts";
import type { TCell } from "./rules.ts";

export const KINDS = [
  "text",
  "long",
  "num",
  "money",
  "pct",
  "date",
  "datetime",
  "one",
  "many",
  "chk",
  "email",
  "phone",
  "link",
  "per",
  "file",
  "rate"
] as const;
/* the names of src/contracts/documents.ts, so that a field's type is a column's type */
export type Kind = (typeof KINDS)[number];
export type Option = { id: string; label: string; sub?: string; tone?: number };

/** the name of each type, its icon and the width a new column of it takes */
export const KIND: { [k in Kind]: { name: string; icon: string; w: number } } = {
  text: { name: "Text", icon: "type", w: 150 },
  long: { name: "Long text", icon: "align-left", w: 230 },
  num: { name: "Number", icon: "hash", w: 100 },
  money: { name: "Money", icon: "euro", w: 116 },
  pct: { name: "Percent", icon: "percent", w: 128 },
  date: { name: "Date", icon: "calendar", w: 124 },
  datetime: { name: "Date and time", icon: "calendar-clock", w: 156 },
  chk: { name: "Checkbox", icon: "square-check", w: 96 },
  one: { name: "One choice", icon: "circle-chevron-down", w: 140 },
  many: { name: "Several choices", icon: "list-checks", w: 190 },
  per: { name: "Team member", icon: "user-round", w: 130 },
  email: { name: "Email", icon: "mail", w: 206 },
  phone: { name: "Phone", icon: "phone", w: 154 },
  link: { name: "Link", icon: "link", w: 190 },
  file: { name: "File", icon: "paperclip", w: 196 },
  rate: { name: "Rating", icon: "star", w: 120 }
};

export const isNumber = (k?: Kind) => k === "num" || k === "money" || k === "pct" || k === "rate";
/** typed in a field over the cell; the others are picked from a list, a calendar or a press */
export const isTyped = (k: Kind) =>
  k === "text" ||
  k === "long" ||
  k === "num" ||
  k === "money" ||
  k === "pct" ||
  k === "email" ||
  k === "phone" ||
  k === "link";
export const isMany = (k?: Kind) => k === "many";

export const emptyOf = (k: Kind): TCell => (isMany(k) ? [] : isNumber(k) ? null : "");
export const isEmpty = (v: TCell) => (Array.isArray(v) ? !v.length : v == null || v === "");
export const same = (a: TCell, b: TCell) => (isEmpty(a) ? isEmpty(b) : JSON.stringify(a) === JSON.stringify(b));

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const two = (n: number) => String(n).padStart(2, "0");
export const dayOf = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;

/** "12 January", "12/01/2027", "tomorrow" or "2027-01-12"; "" for nothing, null when it is no date */
export function dateOf(text: string, today = new Date()): string | null {
  const s = fold(text).trim();
  if (!s) return "";
  const plus = (n: number) => dayOf(new Date(today.getFullYear(), today.getMonth(), today.getDate() + n));
  if (s === "today") return plus(0);
  if (s === "tomorrow") return plus(1);
  let y = 0,
    month = -1,
    day = 0;
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s),
    said = /^(\d{1,2})[ /.-]+([a-z]{3,}|\d{1,2})(?:[ /.,-]+(\d{4}))?$/.exec(s);
  if (iso) [y, month, day] = [+iso[1], +iso[2] - 1, +iso[3]];
  else if (said) {
    day = +said[1];
    month = /\d/.test(said[2]) ? +said[2] - 1 : MONTHS.findIndex(m => said[2].startsWith(m));
    /* a day without a year is the next one that comes, unless it passed less than a month ago */
    y = said[3]
      ? +said[3]
      : today.getFullYear() +
        (new Date(today.getFullYear(), month, day).getTime() < today.getTime() - 31 * 864e5 ? 1 : 0);
  } else return null;
  const d = new Date(y, month, day);
  return month < 0 || month > 11 || d.getDate() !== day || d.getMonth() !== month ? null : dayOf(d);
}
export const sayDate = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return y && m && d ? `${d} ${MONTHS[m - 1][0].toUpperCase()}${MONTHS[m - 1].slice(1)} ${y}` : iso;
};

/** "12 January 14:00" or an ISO time, as the ISO time kept; "" for nothing, null when it is no time */
export function timeOf(text: string, today = new Date()): string | null {
  const s = text.trim();
  if (!s) return "";
  if (/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/.test(s)) return s;
  const m = /^(.*?)(?:,| at)?\s+(\d{1,2})[:h](\d\d)$/.exec(s),
    day = dateOf(m ? m[1] : s, today);
  if (!day) return null;
  const [y, mo, d] = day.split("-").map(Number),
    [h, min] = m ? [+m[2], +m[3]] : [9, 0];
  return h > 23 || min > 59 ? null : new Date(y, mo - 1, d, h, min).toISOString().replace(".000Z", "Z");
}
export const sayTime = (iso: string) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : `${sayDate(dayOf(d))}, ${two(d.getHours())}:${two(d.getMinutes())}`;
};

/** the number written in a text, with or without a sign of money, spaces or commas between thousands */
export function numberOf(text: string): number | null {
  const s = text
    .replace(/[^\d.,-]/g, "")
    .replace(/[.,](?=\d{3}(\D|$))/g, "")
    .replace(",", ".");
  return s === "" || Number.isNaN(Number(s)) ? null : Number(s);
}
export const sayNumber = (n: number) => n.toLocaleString("en-GB", { maximumFractionDigits: 2 });

const YES = /^(yes|true|1|x|on|ticked)$/i;

/** why a text is refused by a column of this type; "" when it can be kept */
export function wrong(kind: Kind, text: string): string {
  const s = text.trim();
  if (!s) return "";
  if (kind === "email" && !/^\S+@\S+\.[^\s.]{2,}$/.test(s)) return "This is not an email address";
  if (kind === "phone" && !/^\+?[\d ()./-]{7,}$/.test(s)) return "This is not a phone number";
  if (kind === "link" && !/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(s)) return "This is not a link";
  if (isNumber(kind) && numberOf(s) === null) return "Write a number";
  if (kind === "date" && dateOf(s) === null) return "Write a date, like 12 January";
  if (kind === "datetime" && timeOf(s) === null) return "Write a date and a time, like 12 January 14:00";
  return "";
}

/** text typed or pasted becomes the value of a column, or undefined when it cannot be one */
export function read(kind: Kind, text: string, options: Option[] = [], free = false): TCell | undefined {
  const s = text.trim();
  if (wrong(kind, s)) return undefined;
  if (kind === "date") return dateOf(s) ?? "";
  if (kind === "datetime") return timeOf(s) ?? "";
  if (kind === "rate") {
    const n = numberOf(s);
    return n === null || n < 1 ? null : Math.min(5, Math.round(n));
  }
  if (isNumber(kind)) return numberOf(s);
  if (kind === "chk") return YES.test(s) ? "yes" : "";
  const known = (x: string) => {
    const f = fold(x.trim()),
      hit =
        options.find(o => fold(o.label) === f) ??
        (kind === "per" ? options.find(o => fold(o.label).split(" ")[0] === f) : undefined);
    return hit?.label ?? (free || !options.length ? x.trim() : undefined);
  };
  if (kind === "one" || kind === "per") return s ? known(s) : "";
  if (kind === "many") {
    const all = s
        ? s
            .split(/\s*[,;]\s*/)
            .filter(Boolean)
            .map(known)
        : [],
      kept = all.filter((x): x is string => x !== undefined);
    return kept.length === all.length ? [...new Set(kept)] : undefined;
  }
  return s;
}

/** a value as a person reads it, and as it is copied or written in a file */
export function say(kind: Kind | undefined, v: TCell): string {
  if (isEmpty(v)) return "";
  if (Array.isArray(v)) return v.join(", ");
  if (kind === "date") return sayDate(String(v));
  if (kind === "datetime") return sayTime(String(v));
  if (kind === "chk") return "Yes";
  if (typeof v === "number") return kind === "money" ? `${sayNumber(v)} €` : kind === "pct" ? `${v}%` : String(v);
  return String(v);
}

/** the address a press on a link, an email or a phone number opens */
export const hrefOf = (kind: Kind, v: string) =>
  kind === "email"
    ? `mailto:${v}`
    : kind === "phone"
      ? `tel:${v.replace(/[^\d+]/g, "")}`
      : /^https?:\/\//i.test(v)
        ? v
        : `https://${v}`;

/* ---------- the figure under a column ---------- */
export const TOTALS = {
  sum: ["Sum", "Sum", true],
  avg: ["Average", "Avg", true],
  med: ["Middle value", "Middle", true],
  min: ["Lowest", "Lowest", true],
  max: ["Highest", "Highest", true],
  pc: ["Filled, in percent", "Filled", false],
  fil: ["Filled", "Filled", false],
  emp: ["Empty", "Empty", false],
  uni: ["Different values", "Different", false]
} as const;
export type Total = keyof typeof TOTALS;
export const isTotal = (s: string): s is Total => s in TOTALS;

export function total(kind: Total, values: TCell[]): string {
  const filled = values.filter(v => !isEmpty(v)),
    n = filled
      .map(v => (typeof v === "number" ? v : null))
      .filter(v => v !== null)
      .sort((a, b) => a - b),
    sum = n.reduce((a, b) => a + b, 0),
    of = (x: number | undefined) => (x === undefined || Number.isNaN(x) ? "–" : sayNumber(Math.round(x)));
  switch (kind) {
    case "sum":
      return of(n.length ? sum : undefined);
    case "avg":
      return of(n.length ? sum / n.length : undefined);
    case "med":
      return of(n.length ? (n[(n.length - 1) >> 1] + n[n.length >> 1]) / 2 : undefined);
    case "min":
      return of(n[0]);
    case "max":
      return of(n[n.length - 1]);
    case "pc":
      return values.length ? `${Math.round((filled.length / values.length) * 100)}%` : "–";
    case "fil":
      return String(filled.length);
    case "emp":
      return String(values.length - filled.length);
    case "uni":
      return String(new Set(filled.map(v => JSON.stringify(v))).size);
  }
}
