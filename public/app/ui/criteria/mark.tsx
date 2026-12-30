/* How much a criterion of a need counts, in the words of the card "What matters for this hire?": what stands beside it where the people
   search scores the people by these marks, and no weight counts. */
import { Badge } from "@astryxdesign/core/Badge";
import type { Criterion } from "../../../../src/screen-types.ts";
import { searchScores } from "../search-score.ts";

type Marked = Pick<Criterion, "must" | "importance">;
const RANK = ["Must-have", "Important", "Nice-to-have"];
const rank = (c: Marked) => (c.must ? 0 : c.importance === "nice" ? 2 : 1);
/** the must-haves first, then what is important, then the wishes: the order they rank people in */
export const byMark = <C extends Marked>(list: C[]) => [...list].sort((a, b) => rank(a) - rank(b));
export const Mark = ({ c }: { c: Marked }) =>
  c.must ? <Badge className="ms-ink" label={RANK[0]} /> : <small data-mark="">{RANK[rank(c)]}</small>;
/** the criteria of a need as a screen lists them: by their marks when these rank the people, else as they are */
export const listed = <C extends Marked>(list: C[]) => (searchScores() ? byMark(list) : list);
