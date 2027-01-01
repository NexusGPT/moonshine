/* The way to the list of possible duplicates on the People page. */
import type { App } from "../../../../src/screen-types.ts";
import { openSheet } from "../people/state.ts";

export function openDuplicates(K: App) {
  K.go("o01-people");
  openSheet("dup");
}
