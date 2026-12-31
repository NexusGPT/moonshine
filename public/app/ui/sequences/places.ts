/* Why a step keeps its place, in words (src/contracts/sequence-places.ts says which). */
import { keptUpTo, type PlaceRun } from "../../../../src/contracts/sequence-places.ts";

/** "" while step `i` may be moved, removed or have a step added before it */
export function whyKept(runs: { [person: string]: PlaceRun } | undefined, i: number) {
  if (i > keptUpTo(runs)) return "";
  const n = Object.values(runs ?? {}).filter(r => r.steps?.[i]).length;
  return n
    ? `Sent to ${n} ${n === 1 ? "person" : "people"}: it keeps its place`
    : "A later step is sent or waiting: this one keeps its place";
}
