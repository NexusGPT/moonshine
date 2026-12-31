/* The written levels of the criteria of a need: one document for the team, by need and criterion. */
import type { Need } from "../../../../src/screen-types.ts";
import { O01NEED } from "../screen-need.ts";
import { AppStore } from "../store.ts";
import { type Level9, ordered } from "./assess-types.ts";

type Doc = { [needAndCriterion: string]: Level9[] };
const doc = () => AppStore.get<Doc>("x.levels", () => ({}));
const at = (n: Need, id: string) => `${O01NEED.key(n)}|${id}`;

export const levelsOf = (n: Need, id: string): Level9[] => ordered(doc()[at(n, id)] ?? []);
/** the criteria of a need, each with its levels where some are written */
export const withLevels = <C extends { id: string }>(n: Need | undefined, crit: C[]) =>
  crit.map(c => {
    const levels = n ? levelsOf(n, c.id) : [];
    return levels.length ? { ...c, levels } : c;
  });
export function keepLevels(n: Need, id: string, levels: Level9[]) {
  if (levels.length) doc()[at(n, id)] = ordered(levels);
  else delete doc()[at(n, id)];
  AppStore.save("x.levels");
}
