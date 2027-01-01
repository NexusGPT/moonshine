/* The order of the people of a need where their scores do not decide it. */
import type { Need } from "../../../src/screen-types.ts";
import { byFit } from "./need-people.ts";
import { type Model, unrated } from "./score-of.ts";
import { MUSTS } from "./verdicts.ts";
import { APPSERVICE } from "./words.ts";

type Named = Parameters<typeof byFit>[1] & { name?: string; score?: number | null };

/** by name, for people who have no score because no criterion counts */
const scoreless = (model: Model, a: Named, b: Named) =>
  unrated(model) ? String(a.name).localeCompare(String(b.name)) : 0;

/** the order of people whose scores are the same: by name where nobody can have one, else by what the people search said of them */
export const tieOf = (model: Model, n: Pick<Need, "added">, a: Named, b: Named) =>
  unrated(model) && !APPSERVICE.searchScores ? scoreless(model, a, b) : byFit(n, a, b);

/** two lines of the need's table that a sorted column does not tell apart: the must-haves first, then the score, then the name */
export const tieRows = <P extends Named>(model: Model, confirmed: boolean, rank: (p: P) => number, a: P, b: P) =>
  (confirmed ? rank(a) - rank(b) || (b.score ?? 0) - (a.score ?? 0) : 0) || scoreless(model, a, b);

/** whether their must-haves rank them (never where the people search scores: it says nothing of each): once they have a score, and also where no criterion counts, so none ever will */
export const ranks = <P>(
  X: { scoreOf: (p: P) => number | null | undefined; critOK: () => unknown; model: Model },
  p: P
) => !APPSERVICE.searchScores && (X.scoreOf(p) != null || (!!X.critOK() && unrated(X.model)));

/** The place a person takes by their must-haves. Where nothing counts, one who is not read yet has passed none: after those
    whose profile leaves a point open, before those who fail one. */
export const orderRank = <P, C extends { must?: boolean }>(
  X: { model: Omit<Model, "crit"> & { crit: readonly C[]; read: (p: P, c: C) => { pending?: boolean } } },
  p: P,
  rank: number
) =>
  !APPSERVICE.searchScores && unrated(X.model) && X.model.crit.some(c => c.must && X.model.read(p, c).pending)
    ? MUSTS.open + 0.5
    : rank;
