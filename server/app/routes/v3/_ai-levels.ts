/* The written levels of score-person's criteria: judge-profile has none, fit-application judges them on the same profile
   lines. Pure: the request's levels -> that step's input, its answer -> a level and a line per criterion. The router skips
   this file (leading _).

   fit-application returns marks only for a need it keeps, one where at least one criterion holds. So the call carries one
   more criterion, ANCHOR, which holds for any profile with a line: without it a person who shows only part of what a level
   asks (a level, but no "yes") would get no level at all. */

import { z } from "zod";
import { fitApplicationInput, mapFit, INBOX_LIMITS as STEP } from "./ai-inbox.ts";

export type Level = { s: number; t: string };
const level = z.looseObject({
  s: z.int().min(1).max(10),
  t: z.string().trim().min(1).max(200)
});
/** The levels of one criterion: none (absent or []), or 2 to 11 with each mark once. */
export const levelsFit = (levels: unknown) =>
  levels == null ||
  (Array.isArray(levels) && !levels.length) ||
  z
    .array(level)
    .min(2)
    .max(11)
    .refine(l => new Set(l.map(x => x.s)).size === l.length)
    .safeParse(levels).success;
export const LEVELS_SAID =
  "the levels of a criterion are 2 to 11 of { s: a whole number 1 to 10, each once, t: at most 200 characters }";

export type LevelRead = {
  outcome: "ok" | "partly" | "late" | "failed" | "shape" | "no-profile";
  asked: number;
  given: number;
};
export type Read = { level: number; line: string | null };

const NEED = "need";
const ANCHOR = {
  id: "anchor",
  kind: "nice" as const,
  question: "The lines state something about this person's work, studies, skills or languages",
  levels: [
    { s: 1, t: "nothing stated" },
    { s: 10, t: "something stated" }
  ]
};

type Asked = { id: string; text: string };
/** The criteria of the judge's input that carry levels, with their levels; the judge's ids are c<place in the request + 1>. */
export function levelled(criteria: Asked[], sent: ({ levels?: Level[] } | undefined)[] | undefined) {
  return criteria.flatMap(c => {
    const levels = sent?.[Number(c.id.slice(1)) - 1]?.levels;
    return levels?.length ? [{ id: c.id, question: c.text, levels }] : [];
  });
}
export type Levelled = ReturnType<typeof levelled>;

/** The step's input for these criteria on these lines: one need, at most as many criteria as the step takes. */
export function levelsInput(
  asked: Levelled,
  { profileLines, needTitle }: { profileLines: string[]; needTitle: string },
  today: string
) {
  return fitApplicationInput(
    {
      kind: "application",
      lines: profileLines.slice(0, STEP.lines).map(l => l.slice(0, STEP.lineChars)),
      needs: [
        {
          id: NEED,
          title: needTitle.slice(0, 200),
          criteria: [
            ANCHOR,
            ...asked.slice(0, STEP.criteria - 1).map(c => ({
              id: c.id,
              kind: "nice" as const,
              question: c.question.slice(0, STEP.questionChars),
              levels: c.levels
            }))
          ]
        }
      ]
    },
    today
  );
}

/** The level and the line of each criterion asked, or null when the answer is not one for this input. */
export function levelsOf(
  output: unknown,
  input: ReturnType<typeof levelsInput>,
  profileLines: string[]
): Map<string, Read> | null {
  const fit = mapFit(z.record(z.string(), z.unknown()).safeParse(output).data ?? {}, input);
  if (!fit.answer?.need) return null;
  return new Map(
    fit.answer.marks
      .filter(m => m.criterionId !== ANCHOR.id)
      .map(m => [m.criterionId, { level: m.level, line: m.line === null ? null : (profileLines[m.line - 1] ?? null) }])
  );
}
