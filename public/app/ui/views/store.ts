/* What a person arranged on a table. A table with cells of one of the lists keeps its views in "ui.views", in the shapes of
   src/contracts/documents.ts; an older table keeps its state in "ui.table". The one door to both; not in the sample. */
import { LISTS, type View, type Views } from "../../../../src/contracts/documents.ts";
import { AppStore } from "../store.ts";
import type { TSaved, TStored, TView } from "../table/rules.ts";

export type List = (typeof LISTS)[number];
export const listOf = (table: string): List | undefined => LISTS.find(l => l === table);

const live = () => !!AppStore && !AppStore.off;
const old = (): { [tableId: string]: TStored } | null =>
  live() ? AppStore.get<{ [tableId: string]: TStored }>("ui.table", {}, 1) : null;
const doc = (): Views | null => {
  if (!live()) return null;
  const d = AppStore.get<Views>("ui.views", { lists: {} }, 1);
  d.lists ??= {};
  return d;
};

export const readTable = (table: string): TStored | undefined => old()?.[table];
export function writeTable(table: string, kept: TStored) {
  const d = old();
  if (!d) return;
  d[table] = kept;
  AppStore.save("ui.table");
}

export const readList = (list: List) => doc()?.lists[list];
/* the server takes 80 letters of a name and 500 of a filter: one longer text would refuse the whole document */
const fit = (v: View): View => ({
  ...v,
  n: v.n.slice(0, 80),
  ...(v.filters
    ? {
        filters: v.filters.map(f => ({
          ...f,
          v: Array.isArray(f.v) ? f.v.slice(0, 500).map(x => x.slice(0, 500)) : f.v.slice(0, 500)
        }))
      }
    : {})
});
export function writeList(list: List, raw: { current: string; views: View[] }) {
  const kept = { ...raw, views: raw.views.map(fit) };
  const d = doc();
  if (!d) return;
  const layout = d.lists[list]?.layout;
  d.lists[list] = { ...kept, ...(layout ? { layout } : {}) };
  AppStore.save("ui.views");
}

const TOTAL = ["sum", "avg", "med", "min", "max", "pc", "fil", "emp", "uni"] as const;
const direction = (d: number): 1 | -1 => (d < 0 ? -1 : 1);

/** a view as the document keeps it; `cols` are the ids of every column, in the order they stand */
export function toView(id: string, n: string, st: TView, cols: string[], folded: string[] = []): View {
  const hide = new Set(st.hide),
    place = (c: string) => {
      const i = st.order?.indexOf(c) ?? -1;
      return i < 0 ? 1000 + cols.indexOf(c) : i;
    },
    all = [...cols].sort((a, b) => place(a) - place(b)),
    shown = all.filter(c => !hide.has(c)),
    totals: NonNullable<View["totals"]> = {};
  for (const [col, kind] of Object.entries(st.calc ?? {})) {
    const t = TOTAL.find(x => x === kind);
    if (t) totals[col] = t;
  }
  return {
    id,
    n: n.slice(0, 80) || "View",
    cols: shown,
    widths: Object.fromEntries(
      Object.entries(st.wd ?? {}).map(([k, w]) => [k, Math.max(20, Math.min(2000, Math.round(w)))])
    ),
    frozen: st.pin ? (shown[st.pin - 1] ?? null) : null,
    sorts: st.sort.map(s => ({ k: s.k, d: direction(s.d) })),
    group: st.group,
    groupDir: direction(st.gd ?? 1),
    folded,
    filters: st.f.map(f => ({ c: f.c, op: f.op, v: f.v })),
    totals,
    line: st.den ? "short" : "medium",
    order: st.ord ?? [],
    names: st.lab ?? {}
  };
}

/** the arrangement a kept view asks for; a column it does not name is not shown */
export function fromView(v: View, cols: string[]): TView {
  const shown = v.cols ?? cols,
    hide = cols.filter(c => !shown.includes(c));
  return {
    f: (v.filters ?? []).map(f => ({ c: f.c, op: f.op, v: f.v })),
    sort: (v.sorts ?? []).map(s => ({ k: s.k, d: s.d })),
    group: v.group ?? null,
    hide,
    order: [...shown, ...hide],
    wd: { ...(v.widths ?? {}) },
    pin: v.frozen ? shown.indexOf(v.frozen) + 1 : 0,
    calc: { ...(v.totals ?? {}) },
    lab: { ...(v.names ?? {}) },
    den: v.line === "short" ? 1 : 0,
    ord: [...(v.order ?? [])],
    gd: v.groupDir ?? 1
  };
}

/** what "ui.table" kept of a list before "ui.views": read once, when the person has no view of any list yet */
export function handOver(list: List, cols: string[]): { current: string; views: View[] } | undefined {
  const d = doc();
  if (!d || Object.keys(d.lists).length || list !== "clients") return;
  const kept = [readTable("clients"), readTable("clients-own")].filter(x => x !== undefined);
  if (!kept.length) return;
  const mine: TSaved[] = kept.flatMap(k => k.mine ?? []),
    views = mine.map(m => toView(m.id, m.name, m.st, cols)),
    now = kept[0];
  views.unshift(toView(now.view, now.view, now, cols, now.coll));
  return { current: now.view, views: [...new Map(views.map(v => [v.id, v])).values()] };
}

/* Cards or table, for a list that offers both: kept with its views; a table that is none of the lists keeps it in "ui.table" */
type Layout = "cards" | "table";
const layouts = () => (live() ? AppStore.get<{ layouts?: { [table: string]: Layout } }>("ui.table", {}, 1) : null);
export function readLayout(table: string) {
  const list = listOf(table);
  return list ? readList(list)?.layout : layouts()?.layouts?.[table];
}
export function writeLayout(table: string, layout: Layout) {
  const list = listOf(table);
  if (list) {
    const d = doc();
    if (!d) return;
    d.lists[list] = { views: [], ...d.lists[list], layout };
    return AppStore.save("ui.views");
  }
  const d = layouts();
  if (!d) return;
  d.layouts = { ...d.layouts, [table]: layout };
  AppStore.save("ui.table");
}
