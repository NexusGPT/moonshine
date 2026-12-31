/* A range of years said in words ("2-5 years", "two to five years", "between 2 and 5 years of experience"): the search and the criteria
   take the same range. */

const WORDS =
  "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty";
const NAMES = WORDS.split(" ");
const NUMBER = `(?:\\d{1,2}|${NAMES.join("|")})`;
const RANGE = new RegExp(
  `\\b(?:between\\s+)?(${NUMBER})\\s*(?:-|–|to|and)\\s*(${NUMBER})\\s*(?:\\+\\s*)?(?:years?|yrs?|ans|jaar)\\b`,
  "i"
);
const value = (said: string) => (/^\d/.test(said) ? Number(said) : NAMES.indexOf(said.toLowerCase()) + 1);

export type Range = { min: number; max: number; from: string };
/* "a contract of 2 to 3 years", "2 to 3 years project": a length of the job, which asks nothing of the person */
const BEFORE = /\b(contract|project|mission|assignment|programme|program)s?\s+(of|for)\s+$/i;
const AFTER = /^\s*(fixed[- ]term\s+)?(contract|project|mission|assignment|programme|program)\b/i;
/** the first range of years the text asks of the person; a range that runs backwards is none */
export function rangeIn(text: string): Range | null {
  const found = new RegExp(RANGE, "gi");
  for (const m of text.matchAll(found)) {
    if (BEFORE.test(text.slice(0, m.index)) || AFTER.test(text.slice(m.index + m[0].length))) continue;
    const min = value(m[1]),
      max = value(m[2]);
    if (min < max && max <= 30) return { min, max, from: m[0] };
  }
  return null;
}
/** the name of the criterion the range makes */
export const rangeName = (r: Range) => `${r.min} to ${r.max} years of experience`;
