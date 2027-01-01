import { noAi, nothingConnected } from "./not-connected.ts";
import { NOAI, noScore, UNREAD } from "./verdicts.ts";
import { APPSERVICE } from "./words.ts";

/** THE score of a person: what each scored criterion counts for them (0 to 10, a point the profile does not state already counted as the
    need's neutral value), by its weight, of 100 and not rounded. Every page and the calibration use this one. */
export function scoreOfCounted<C extends { id: string }>(
  scored: readonly C[],
  weights: { [id: string]: number },
  counted: (c: C) => number
) {
  const all = scored.reduce((a, c) => a + (weights[c.id] || 0), 0);
  return all ? (scored.reduce((a, c) => a + (weights[c.id] || 0) * counted(c), 0) * 10) / all : 0;
}

/** With no criterion that counts in the score there is no score: a 0 would say that nobody fits. */
export const NOTHING_COUNTS = "No criterion counts in the score";
export const nothingCounts = (scored: readonly { id: string }[], weights: { [id: string]: number }) =>
  !scored.some(c => weights[c.id]);
export type Model = {
  crit: readonly unknown[];
  scored: readonly { id: string }[];
  S: { w: { [id: string]: number } };
};
/** a need that has criteria and none of them counts. One with no criteria held keeps the score stored with its people. */
export const unrated = (model: Model) => model.crit.length > 0 && nothingCounts(model.scored, model.S.w);
/** Nobody can have a score yet, so a filter on it keeps nobody out. Else who has none is not among those "at least 70". */
export const scoresHeld = (X: { critOK: () => unknown; model: Model }) =>
  !APPSERVICE.searchScores && (noAi() || !X.critOK() || unrated(X.model));
/** the empty place of a score: a dash that says why */
export const emptyScore = (
  X: {
    model: Model;
    noScore: (size?: number, why?: string) => string;
  },
  size: number | undefined,
  confirmed: boolean,
  noAi: boolean
) =>
  APPSERVICE.searchScores
    ? noScore(size, `${APPSERVICE.searchHead} scores only the people it finds for this need.`)
    : unrated(X.model)
      ? noScore(size, NOTHING_COUNTS)
      : X.noScore(size, confirmed ? (noAi ? NOAI : UNREAD) : undefined);
/** "No AI connected", once over a list where somebody has no score; null when an AI is there, or the people search scores */
export const scoreLine = <P>(X: { scoreOf: (p: P) => number | null | undefined }, people: readonly P[]) =>
  !APPSERVICE.searchScores && people.some(p => X.scoreOf(p) == null) ? nothingConnected("ai-steps") : null;

/** Whether a criterion's answer can be shown for a person: once they have a score, and also where no criterion counts, so none
    ever will, as soon as the AI has read them on it. Never where the people search scores: it says nothing of each. */
export const sayable = <P, C>(
  X: {
    scoreOf: (p: P) => number | null | undefined;
    critOK: () => unknown;
    model: Model & { read: (p: P, c: C) => { pending?: boolean } };
  },
  p: P,
  c: C
) =>
  !APPSERVICE.searchScores &&
  (X.scoreOf(p) != null || (!!X.critOK() && unrated(X.model) && !X.model.read(p, c).pending));
