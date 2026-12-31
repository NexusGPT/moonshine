/* What only the call with a person settles: a work permit, a start date, shifts. Nobody writes it on a profile, so it is no criterion of
   the score: it stays with the need as a question for the first call. */
import type { ReadNeedCriterion } from "../../../src/screen-types-answers.ts";

export const isForCall = (c: ReadNeedCriterion) => c.where === "call";
const MUST = "Must-have · ";
/** a question as the need keeps it (Need.callQuestions) */
export const callLine = (name: string, must = false) => (must ? MUST : "") + name;
const words = (line: string) => (line.startsWith(MUST) ? line.slice(MUST.length) : line).trim().toLowerCase();
/** a new draft of the criteria of a need that has questions already: the lines a profile answers, and its questions with the new ones.
    One it has already stays as the recruiter left it, a must-have or not. */
export function drafted(list: ReadNeedCriterion[], questions: string[] = []) {
  const has = new Set(questions.map(words)),
    asked = list.filter(isForCall).map(c => callLine(String(c.name).trim(), c.type === "hard"));
  return { read: list.filter(c => !isForCall(c)), questions: [...questions, ...asked.filter(q => !has.has(words(q)))] };
}
