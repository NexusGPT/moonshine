/* The score of a person, as every screen asks for it, and who gives it: the app's own AI, or the people search. A people search that scores
   whom it finds against what the need asks for (its connector says so: boot.ts app.search.scores) gives the one score there is: the app's own
   AI reads nobody for it, and no weight counts. Somebody it did not find for this need has no score, and what stands in its place says where
   they are known from. */
import type { App, Confirmation, Need, NeedAdded, Needs, Person } from "../../../src/screen-types.ts";
import { addedOf, fitIn } from "./need-people.ts";
import { nothingConnected, notReady } from "./not-connected.ts";
import { NOAI, UNREAD, noScore } from "./verdicts.ts";
import { APPSERVICE } from "./words.ts";

export const searchScores = () => APPSERVICE?.searchScores === true;
/** the score of a fit, a whole number; null when it has none */
export const scoreOfFit = (fit: NeedAdded["fit"] | Person["fit"]) =>
  typeof fit?.score === "number" && Number.isFinite(fit.score) ? Math.round(fit.score) : null;
export const foundScore = (n: Pick<Need, "added"> | null | undefined, p: Person) => scoreOfFit(fitIn(n, p));

/** a person of the need the search gave no score, in two words */
export function knownAs(n: Pick<Need, "added"> | null | undefined, p: Person, inCrm: boolean) {
  const mark = n && addedOf(n, p);
  return inCrm ? "In the CRM" : mark && typeof mark === "object" && mark.known ? "Found before" : "Not scored";
}
export const NO_SCORE = () => `${APPSERVICE.searchHead} scores only the people it finds for this need.`;

/** what the needs answer of a score (data.ts); askFor: the app's AI reads this person, in the background */
export const scoresOf = (
  K: App,
  X: Needs,
  own: { critOK(n?: Need): Confirmation | null; noAi(): boolean; askFor(p: Person): void }
): Pick<Needs, "noScore" | "scoreLine" | "scoreOf" | "ringOf" | "critLine"> => ({
  noScore: (size, why) => noScore(size, notReady("ai-steps") && !searchScores() ? "" : why),
  scoreLine: people =>
    !searchScores() && people.some(p => X.scoreOf(p) == null) ? nothingConnected("ai-steps") : null,
  scoreOf(p, n) {
    if (searchScores()) return foundScore(n || X.open, p);
    if (!own.critOK(n)) return null;
    if (p.score == null) own.askFor(p);
    return p.score;
  },
  ringOf(p, size, n) {
    const score = X.scoreOf(p, n);
    /* somebody who joined the need a moment ago holds no score of their own yet */
    if (score != null) return K.ring({ ...p, score }, size);
    return X.noScore(size, searchScores() ? NO_SCORE() : own.critOK(n) ? (own.noAi() ? NOAI : UNREAD) : undefined);
  },
  critLine: n =>
    searchScores() || own.critOK(n)
      ? ""
      : `<p class="muted" data-critline style="display:flex;align-items:center;gap:8px;margin:0">${K.ic("scale")}<span>Scores appear when the assessment criteria of this need are confirmed.</span><a class="lnk" data-go="o01-criteria">Review the criteria</a></p>`
});
