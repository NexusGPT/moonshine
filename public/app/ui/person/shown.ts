/* A person's profile as lists, from the CRM copy when it holds them, else from the search or the sample. */
import type { Person } from "../../../../src/screen-types.ts";
import type { Job } from "./parts.tsx";
import { between, decode, languages, list, newest, type Spoken, span } from "./text.ts";
import type { CrmPerson } from "./types.ts";

export type Shown = {
  summary: string;
  jobs: Job[];
  schools: Job[];
  training: string;
  skills: string[];
  spoken: string[];
};
const names = (xs: (string | { name?: string } | null)[] | undefined) =>
  (xs ?? []).flatMap(s => decode(typeof s === "string" ? s : s?.name) || []);

/** the years of a job; "today" for one without an end */
function yearsOf(from: unknown, to: unknown) {
  const year = (v: unknown) => Number(String(v ?? "").match(/\d{4}/)?.[0]) || undefined,
    a = year(from);
  return a ? { from: a, to: year(to) ?? new Date().getFullYear() } : {};
}

export function fromCopy(q: CrmPerson, p: Person): Shown {
  const spoken: Spoken[] | undefined = q.languageLevels?.length ? q.languageLevels : q.languages;
  return {
    summary: q.summary?.trim() ?? "",
    jobs: newest(q.positions).map(x => ({
      title: x.title || "Not stated",
      at: x.company,
      when: [between(x.from, x.to), x.location].filter(Boolean).join(" · "),
      text: x.description,
      ...yearsOf(x.from, x.to)
    })),
    schools: list(q.diplomas).map(d => ({ title: String(d) })),
    training: String(q.training ?? "").trim(),
    skills: names(q.skills ?? p.skills),
    spoken: languages(spoken)
  };
}
export const fromPerson = (p: Person): Shown => ({
  summary: decode(p.summary || p.about).trim(),
  jobs: (p.positions ?? [])
    .filter(x => !p.pdl || x.company || x.from || x.to || x.description || x.title !== p.headline)
    .map(x => ({
      title: decode(x.title) || "Not stated",
      at: [decode(x.company), decode(x.industry)].filter(Boolean).join(" · "),
      company: decode(x.company),
      site: x.website,
      when: [span(x.from, x.to, new Date().getFullYear()), decode(x.location)].filter(Boolean).join(" · "),
      text: decode(x.description),
      ...yearsOf(x.from, x.to)
    })),
  schools: (p.education ?? []).map(x => {
    const what = [x.degree, x.field].map(decode).filter(Boolean).join(", ");
    return {
      title: decode(x.school) || what || "Not stated",
      at: x.school ? what : "",
      when: x.from && x.to ? `${x.from} to ${x.to}` : String(x.from || x.to || "")
    };
  }),
  training: "",
  skills: names(p.skills),
  spoken: languages(p.languages)
});
