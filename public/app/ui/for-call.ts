/* What only the call with a person settles: a work permit, a start date, shifts. Nobody writes it on a profile, so it is no criterion of
   the score: it stays with the need as a question for the first call. */
import type { ReadNeedCriterion } from "../../../src/screen-types-answers.ts";

export const isForCall = (c: ReadNeedCriterion) => c.where === "call";
/** a question as the need keeps it (Need.callQuestions) */
export const callLine = (name: string, must = false) => (must ? `Must-have · ${name}` : name);
/** a new draft of the criteria of a need that has questions already: the lines a profile answers, and its questions with the new ones */
export function drafted(list: ReadNeedCriterion[], questions: string[] = []) {
  const asked = list.filter(isForCall).map(c => callLine(String(c.name).trim(), c.type === "hard"));
  return { read: list.filter(c => !isForCall(c)), questions: [...new Set([...questions, ...asked])] };
}
