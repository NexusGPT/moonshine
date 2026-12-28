/* What a found record keeps of a person of a search. */
import type { Person } from "../../../src/screen-types.ts";

/* vendor, runId and lite: the people search that answered, the run that found the person ("Get full info" asks that run), and whether
   the whole record was not read yet */
const FIELDS: (keyof Person)[] = [
  "name",
  "short",
  "initials",
  "headline",
  "current",
  "location",
  "linkedin",
  "years_total",
  "positions",
  "languages",
  "skills",
  "summary",
  "education",
  "certifications",
  "contact",
  "firstName",
  "lastName",
  "place",
  "company",
  "open_to_work",
  "interests",
  "jobLastVerified",
  "cm",
  "ct",
  "vendor",
  "runId",
  "lite"
];

/** A copy of what is kept of a person a search found. */
export const foundFields = (p: Partial<Person>): Partial<Person> =>
  Object.fromEntries(FIELDS.flatMap(k => (p[k] === undefined ? [] : [[k, JSON.parse(JSON.stringify(p[k]))]])));
