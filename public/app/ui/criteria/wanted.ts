/* Which group a criterion written in the window goes to: the one whose + opened it. In a file of its own, so that the state of the
   page reads it without the screen's components. */
import type { Criterion, Needs } from "../../../../src/screen-types.ts";
import type { Kind9 } from "./assess-types.ts";

let wanted: Kind9 | undefined;
export const want = (kind: Kind9 | undefined) => {
  wanted = kind;
};
/** kept with the criterion, so the need says it again after a reload */
export function rank(X: Needs, c: Criterion, kind: "important" | "nice") {
  c.importance = kind;
  const was = X.spec[c.id];
  X.spec[c.id] = { ...(was && !Array.isArray(was) ? was : {}), importance: kind };
}
export function placeAdded(X: Needs, c: Criterion) {
  const to = wanted;
  wanted = undefined;
  if (to === "important" || to === "nice") rank(X, c, to);
}
