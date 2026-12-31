/* What other screens ask of the searches: people join a need, a search starts its run, the runs of the timer are read. The searches of a
   need are its Searches tab (searches/tab.tsx); the addresses of the old pages lead there (old-pages.ts). */
import type { App, Need, Person } from "../../../src/screen-types.ts";
import { APP } from "../_kit/app.ts";
import { data, R } from "./searches/base.ts";
import { model } from "./searches/model.ts";
import { addPeople } from "./searches/need-add.ts";
import type { AddMeta } from "./searches/types.ts";

/** The people join the need at a step. */
export const O01NEEDADD = (n: Need, people: Person[], meta?: AddMeta) => addPeople(APP, n, people, meta);
/** Search `at` opens in the need's Searches tab, which then starts its run. */
export const O01SRGO = (at: number) => {
  R.goAt = at;
};
/** The people that the runs of a real store brought are read once, by the first screen that needs them. */
export const O01SRTAKE = (K: App) => {
  if (data(K).real) model(K);
};
