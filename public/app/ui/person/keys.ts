/* The keys of the page of a person, with or without a need around it: J and K walk the list, Y M N answer in the need shown (S and X
   too inside a need, as the page of a need had them), Escape leaves. */
import type { App, Person } from "../../../../src/screen-types.ts";
import { data } from "../people/members.ts";
import { answer } from "./view/decide.tsx";
import { needsOf } from "./view/model.ts";
import { inNeed, walk } from "./walk.ts";

/** the need the page is about: the one picked on it, else the open one */
export const AT: { need: number | null } = { need: null };

export function pageKey(K: App, p: Person | null, k: string, e?: { preventDefault(): void }) {
  /* an open window or menu takes the key itself */
  if (!p || document.querySelector("#view dialog[open], #view [popover]:popover-open")) return;
  if (k === "j" || k === "k") {
    walk(K, p, k === "j" ? 1 : -1);
    return true;
  }
  const rows = needsOf(K, p),
    row = rows.find(n => n.n === (AT.need ?? data(K).open?.i)) ?? rows[0],
    key = inNeed() && k === "s" ? "y" : inNeed() && k === "x" ? "n" : k;
  if (!row || row.closed || !answer(K, p, row, key)) return;
  e?.preventDefault();
  return true;
}
