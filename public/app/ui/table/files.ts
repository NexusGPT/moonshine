/* The files a table makes: a sheet and a text file that are downloaded. The report is report.tsx. */
import type { App } from "../../../../src/screen-types.ts";
import type { Action } from "../../_kit/react/popup.tsx";
import type { Model } from "./model.ts";
import { exportChoices } from "./export.tsx";
import { csvOf } from "./rules.ts";
import { type Cell, xlsx } from "./xlsx.ts";

const day = () => {
  const d = new Date();
  return {
    file: [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, "0")).join("-"),
    words: d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
  };
};
const people = <R>(T: Model<R>, n: number) => `${n} ${T.spec.noun[n === 1 ? 0 : 1]}`;

export async function saveCsv<R>(K: App, T: Model<R>, which: "view" | "ticked") {
  const { head, lines } = await T.sheet(which),
    name = `${T.spec.file}-${day().file}.csv`;
  save(new Blob([csvOf([head, ...lines])], { type: "text/csv" }), name);
  K.toast(`${name}: ${people(T, lines.length)}, ${head.length} columns`);
}

const save = (blob: Blob, name: string) => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
};

/** a value of a column as the sheet keeps it: a number as a number, a day as a day */
export function sheetCell(kind: string | undefined, v: unknown): Cell {
  if (Array.isArray(v)) return { v: v.join(", ") };
  if (typeof v === "number") return { v, style: kind === "money" ? "money" : kind === "pct" ? "pct" : "number" };
  const text = typeof v === "string" ? v : "";
  if (kind === "chk") return { v: text ? "Yes" : "" };
  const at = kind === "date" || kind === "datetime" ? /^(\d{4})-(\d\d)-(\d\d)$/.exec(text) : null;
  /* a day alone is that day wherever it is read */
  if (at) return { v: new Date(Number(at[1]), Number(at[2]) - 1, Number(at[3])), style: "date" };
  if (kind === "datetime" && !Number.isNaN(Date.parse(text))) return { v: new Date(text), style: "datetime" };
  return { v: text };
}

export async function saveXlsx<R>(K: App, T: Model<R>, which: "view" | "ticked") {
  const { head, lines, cols } = await T.sheet(which),
    name = `${T.spec.file}-${day().file}.xlsx`,
    cells = lines.map(line => line.map((v, i) => sheetCell(i ? cols[i - 1]?.kind : undefined, v)));
  save(
    new Blob([xlsx(T.spec.title, head, cells)], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    }),
    name
  );
  K.toast(`${name}: ${people(T, lines.length)}, ${head.length} columns`);
}

/** the files of a table as actions, for a menu a page draws itself: the same choices as the button's */
export function exportActions<R>(K: App, T: Model<R>): Action[] {
  /* on a wide screen Export stands on the head line itself */
  if (!globalThis.matchMedia?.("(max-width: 760px)").matches) return [];
  return exportChoices(K, T).map(a => ({ ...a, label: `Export: ${a.label}` }));
}
