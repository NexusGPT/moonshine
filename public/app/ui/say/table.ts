/* The words of the table every list stands on: its tools, its views, the types of a field of one's own, the totals. Each text
   says what the code does. A column's own word is written by the page that owns the column (docs/TABLE.md). */
import { BL, GY, PL, an, box, g, n, tick, tx } from "../../_kit/react/say/draw.ts";
import type { Word, Words } from "./index.ts";

const paper = `<rect x="42" y="12" width="184" height="88" rx="10" fill="#fff" stroke="#e2e7f2"/>`;
const bar = (x: number, y: number, w: number, c = "#d5dceb", a = "") =>
  `<rect x="${x}" y="${y}" width="${w}" height="6" rx="3" fill="${c}" ${a}/>`;
/** lines of a small table, each of its own length */
const rows = (widths: number[], move = "up9", from = 0, c = "#d5dceb") =>
  widths.map((w, i) => g(58, 24 + i * 17, bar(0, 0, w, c), an(move, from + i * 140))).join("");
const column = (x: number, fill: string, a = "") =>
  g(
    x,
    56,
    `<rect x="-18" y="-34" width="36" height="68" rx="7" fill="${fill}"/>${n(3, i => bar(-10, -20 + i * 18, 20, "#fff"))}`,
    a
  );
const chip = (words: string, x: number, y: number, a: string, c = "#e8eefc", w = 70) =>
  g(x, y, `<rect x="${-w / 2}" y="-12" width="${w}" height="24" rx="12" fill="${c}"/>${tx(words, 0, 4, "sl")}`, a);
/** a cell that holds one value of a type */
const cell = (value: string) =>
  `<rect x="54" y="34" width="160" height="44" rx="10" fill="#fff" stroke="#dbe2f2"/>${g(134, 61, tx(value, 0, 0, "sl"), an("pop9", 200))}`;
const field = (title: string, value: string, what: string): Word => ({
  title,
  pic: cell(value),
  text: `A field your team added. ${what}`
});
const figure = (title: string, value: string, text: string): Word => ({
  title,
  pic: `${paper}${rows([64, 80, 52])}<path d="M54 78H214" stroke="#dbe2f2"/>${g(188, 92, tx(value, 0, 0, "sl"), an("pop9", 520))}`,
  text
});

export const words: Words = {
  sort: {
    title: "Sort",
    pic: `${paper}${rows([140, 108, 78, 46], "growx9")}${g(206, 56, box("↓", BL, 22), an("pop9", 620))}`,
    text: "Puts the lines in the order of a column. With several, the second orders the lines the first leaves equal."
  },
  group: {
    title: "Group",
    pic: `${g(134, 34, `<rect x="-92" y="-22" width="184" height="40" rx="9" fill="#fff" stroke="#e2e7f2"/>${bar(-76, -10, 90, BL)}${bar(-76, 4, 120)}`, an("up9", 0))}${g(134, 82, `<rect x="-92" y="-20" width="184" height="38" rx="9" fill="#fff" stroke="#e2e7f2"/>${bar(-76, -9, 60, "#7db4f5")}${bar(-76, 4, 100)}`, an("up9", 220))}`,
    text: "Puts the lines with the same value of one column together, under that value, with their count. A group folds."
  },
  columns: {
    title: "Columns",
    pic: `${column(84, GY)}${column(128, GY)}${column(172, PL, an("fly9", 200, 50, 0))}${g(206, 40, box("+", BL, 20), an("pop9", 700))}`,
    text: "Chooses which columns stand, and in what order. A column left out keeps its values."
  },
  export: {
    title: "Export",
    pic: `${paper}${rows([90, 70, 80], "up9")}${g(188, 56, box("↓", BL, 26), an("fly9", 420, 0, -30))}`,
    text: "Excel, CSV or a report to print, of what is on screen. With lines ticked, of those alone."
  },
  cards: {
    title: "Cards",
    pic: `${n(3, i => g(80 + i * 54, 56, `<rect x="-23" y="-32" width="46" height="64" rx="8" fill="#fff" stroke="#dbe2f2"/><circle cy="-12" r="9" fill="${PL}"/>${bar(-14, 6, 28)}${bar(-14, 17, 18)}`, an("pop9", i * 160)))}`,
    text: "One card for each line, with what matters most on it. The same lines, filters and views as the table."
  },
  table: {
    title: "Table",
    pic: `${paper}${rows([150, 132, 150, 120], "up9")}<path d="M108 20V92M164 20V92" stroke="#eef1f8"/>`,
    text: "One line for each, with a column for each fact. The same lines, filters and views as the cards."
  },
  "view-first": {
    title: "First view",
    pic: `${chip("All", 92, 30, an("pop9", 0), "#e8eefc", 52)}${rows([150, 132, 150], "up9", 200)}`,
    text: "Every line of this list. The number counts them. What you change here is kept for you alone."
  },
  view: {
    title: "View",
    pic: `${chip("View", 96, 30, an("pop9", 0))}${g(172, 30, tick(BL), an("pop9", 300))}${rows([120, 96], "up9", 200)}`,
    text: "A view that came with the list: a filter and an order already set. Change it and Back to the start sets it right."
  },
  "view-own": {
    title: "Your view",
    pic: `${chip("Mine", 96, 30, an("fly9", 0, -40, 0), "#e3ebff")}${rows([140, 100, 120], "up9", 250)}`,
    text: "A view you saved, with its filters, sort, groups and columns. Only you see it. Its menu renames or deletes it."
  },
  add: {
    title: "Add a column",
    pic: `${column(92, GY)}${column(136, GY)}${g(188, 56, `<rect x="-18" y="-34" width="36" height="68" rx="7" fill="none" stroke="${BL}" stroke-width="1.6" stroke-dasharray="4 4"/>`, an("fade9", 250))}${g(188, 56, box("+", BL, 22), an("pop9", 520))}`,
    text: "Shows a column that is left out, or makes a new field of your own for every line of this list."
  },
  ticks: {
    title: "Tick the lines",
    pic: `${paper}${n(3, i => g(68, 32 + i * 24, tick(BL), an("pop9", i * 200)) + bar(88, 29 + i * 24, 110 - i * 14))}`,
    text: "Ticks every line shown. A bar then offers what can be done to all of them at once. Shift ticks a run."
  },
  lock: {
    title: "Freeze",
    pic: `${column(78, PL)}${column(132, GY, an("fly9", 0, 60, 0))}${column(176, GY, an("fly9", 80, 60, 0))}<path d="M102 18V94" stroke="${BL}" stroke-width="2"/>`,
    text: "Keeps the columns up to this one at the left while the others scroll sideways."
  },
  hide: {
    title: "Hide",
    pic: `${column(92, GY)}${column(136, PL, an("fade9", 0))}${column(180, GY, an("fly9", 420, 44, 0))}`,
    text: "Takes the column out of this view. Its values stay, and Columns brings it back."
  },
  "field-text": field("Text", "A short note", "One line of words per record."),
  "field-long": field("Long text", "Two or three lines", "Longer words; Shift Enter starts a new line."),
  "field-num": field("Number", "12", "A number. It can be summed and averaged under the column."),
  "field-money": field("Money", "€ 82,000", "An amount in euros. It can be summed under the column."),
  "field-pct": field("Percent", "45%", "A share out of a hundred."),
  "field-date": field("Date", "12 January 2027", "A day, typed in words or picked from a calendar."),
  "field-datetime": field("Date and time", "12 January, 14:00", "A day and an hour."),
  "field-one": field("One choice", "Senior", "One of the choices of the field. A new word typed becomes a choice."),
  "field-many": field("Several choices", "Senior · Lead", "Any number of the choices of the field."),
  "field-chk": field("Checkbox", "✓", "Yes or nothing."),
  "field-per": field("Team member", "Aline", "One person of your team."),
  "field-email": field("Email", "name@site.example", "An address. A press writes to it."),
  "field-phone": field("Phone", "+44 20 7946 0099", "A number. A press calls it."),
  "field-link": field("Link", "site.example", "A web address. A press opens it."),
  "field-file": field("File", "Certificate.pdf", "One file per record, kept in Moonshine, up to 5 MB."),
  "field-rate": field("Rating", "★★★★☆", "One to five stars. The same star again takes them away."),
  total: {
    title: "Total",
    pic: `${paper}${rows([64, 80, 52])}<path d="M54 78H214" stroke="#dbe2f2"/>${g(188, 92, tx("Σ", 0, 0, "sl"), an("pop9", 520))}`,
    text: "A figure under the column over the lines the list holds now: a press chooses which one."
  },
  "total-sum": figure("Sum", "196", "The values of the column added, over the lines shown."),
  "total-avg": figure("Average", "65", "The sum of the values divided by the number of lines that have one."),
  "total-med": figure("Middle value", "64", "Half of the values are lower, half are higher."),
  "total-min": figure("Lowest", "52", "The smallest value among the lines shown."),
  "total-max": figure("Highest", "80", "The largest value among the lines shown."),
  "total-pc": figure("Filled, in percent", "75%", "The share of the lines shown that have a value here."),
  "total-fil": figure("Filled", "3", "How many of the lines shown have a value here."),
  "total-emp": figure("Empty", "1", "How many of the lines shown have nothing here."),
  "total-uni": figure("Different values", "2", "How many different values stand in the column.")
};
