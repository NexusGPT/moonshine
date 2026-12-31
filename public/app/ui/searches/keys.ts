/* The keys of the open search: Escape closes what was opened last; beside a person, J and K walk the list, S takes them into the need and X
   skips them; the table has its own. Each says whether it took the key. */
import type { App } from "../../../../src/screen-types.ts";
import { again, R } from "./base.ts";
import { addPerson, closePerson, skip, step } from "./people-moves.ts";
import { escTable, tableKey } from "./people-table.ts";

export function escOpen(K: App): boolean {
  if (R.full) R.full = false;
  else if (R.sched != null) R.sched = null;
  else if (R.askAdd != null || R.askSel) Object.assign(R, { askAdd: null, askSel: false });
  else if (R.person != null) {
    closePerson(K);
    return true;
  } else if (R.critPan) R.critPan = false;
  else return R.sel != null && escTable();
  again(K);
  return true;
}

export function searchKey(k: string, e: KeyboardEvent, K: App): boolean {
  if (R.person != null && R.sched == null) {
    const does = { j: () => step(K, 1), k: () => step(K, -1), s: () => addPerson(K, R.person ?? 0), x: () => skip(K) };
    if (k === "j" || k === "k" || k === "s" || k === "x") {
      e.preventDefault();
      does[k]();
      return true;
    }
  }
  return R.sel != null && tableKey(k, e);
}
