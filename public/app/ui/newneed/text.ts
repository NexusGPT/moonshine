/* What this computer finds in a job description as it is typed, with no AI and no call: fields by fixed words. It marks them in the text
   and guesses a title; it decides nothing. */

import type { Needs } from "../../../../src/screen-types.ts";
import type { NewNeedSearch } from "../../../../src/screen-types-answers.ts";
import { eitherSaid } from "../search/sentence.ts";
import { namedAfterIn, townOf, yearsOf } from "../searches/read-sentence.ts";
import { placeEnd } from "../town-country.ts";
import { titleIn } from "./facts-in.ts";
import { readSearchForm, same } from "./search.ts";
import { clients } from "./state.ts";
import { rangeIn } from "./years.ts";

type Field = {
  id: string;
  label: string;
  icon: string;
  /** where the value goes */
  to: string;
  re?: RegExp;
  max?: number;
  /** values offered when the text has none (the sample) */
  add?: string[];
};
const NUM = "(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten)";
const FIELDS: Field[] = [
  {
    id: "title",
    label: "Job title",
    icon: "briefcase",
    to: "Job titles",
    re: /\b((?:[a-z&]+ ){0,3}(?:managers?|engineers?|planners?|advisors?|controllers?|analysts?|directors?|buyers?))\b/gi,
    max: 1,
    add: ["Contract manager"]
  },
  { id: "client", label: "Client", icon: "building-2", to: "Matched in the CRM" },
  {
    id: "years",
    label: "Years of experience",
    icon: "clock",
    to: "Years of experience",
    re: new RegExp(`\\b((?:at least |minimum )?(?:${NUM} ?(?:to|-|–) ?)?${NUM}\\+? years?(?: or more)?)`, "gi"),
    add: ["5+ years"]
  },
  {
    id: "ind",
    label: "Industry",
    icon: "factory",
    to: "Industries",
    re: /\b(infrastructure|energy|rail|grid|utilities|construction|civil works|payments|banking|finance|fintech|insurance|software|telecoms?|healthcare|retail|logistics)\b/gi,
    add: ["Infrastructure"]
  },
  {
    id: "key",
    label: "Keywords",
    icon: "text-search",
    to: "Keywords",
    re: /\b(contract management|claim management|procurement|tenders?|planning|primavera|fidic|safety|cost control|python|java|kotlin|sql|javascript|typescript|scala|spark|kafka|kubernetes|docker|terraform)\b/gi,
    add: ["contract management"]
  },
  {
    id: "deg",
    label: "Degree",
    icon: "graduation-cap",
    to: "Review in criteria",
    re: /\b(master|bachelor|doctorate|phd|degree|diploma)\b/gi,
    add: ["Master"]
  },
  {
    id: "loc",
    label: "Location",
    icon: "map-pin",
    to: "Locations",
    re: /\b(belgium|brussels|antwerp|ghent|bruges|leuven|mechelen|hasselt|kortrijk|namur|mons|charleroi|li[eè]ge|flanders|wallonia|luxembourg)\b/gi,
    add: ["Belgium", "Brussels"]
  },
  {
    id: "lang",
    label: "Languages",
    icon: "languages",
    to: "Spoken languages",
    re: /\b(french|dutch|english|german)\b/gi,
    add: ["French", "Dutch"]
  }
];
type Mark = { field: string; from: number; to: number; said: string };

const plain = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const capital = (s: string) => s.replace(/^\w/, c => c.toUpperCase());

type Hit = { from: number; said: string };
/** every place name this computer knows: the people search's own list, and the city of each time zone */
const places = () =>
  new Set(
    [
      ...(window.O01LISTS?.loc?.values ?? []).map(x => townOf(x.v)),
      ...Intl.supportedValuesOf("timeZone").map(z => (z.split("/").pop() ?? "").replaceAll("_", " "))
    ].map(p => p.toLowerCase())
  );
/** the places a text names after "in". Only a known name counts, so "in Python" is no place, and neither is "Nice to have" */
function placesIn(text: string): Hit[] {
  const said = namedAfterIn(text);
  if (!said.length) return [];
  const known = places();
  return said.flatMap(({ said, from }) => {
    const name = [said, said.split(" ")[0]].find(p => known.has(p.toLowerCase()));
    return name ? [{ from, said: name }] : [];
  });
}
/** each place with its country, and that country not as a place of its own */
function whole(text: string, places: Hit[]): Hit[] {
  const all = places.map(({ from, said }) => ({ from, to: placeEnd(text, from, from + said.length) }));
  return all
    .filter(p => !all.some(o => o.from < p.from && p.to <= o.to))
    .map(({ from, to }) => ({ from, said: text.slice(from, to) }));
}
/** where a text says a field, in its order */
function hits(f: Field, text: string, re = f.re): Hit[] {
  const said = (re ? [...text.matchAll(re)] : []).slice(0, f.max).map(m => ({ from: m.index, said: m[0] }));
  if (f.id === "loc") return whole(text, [...said, ...placesIn(text)]);
  if (f.id !== "title") return said;
  return said.map(h => ({ from: h.from + h.said.length - titleIn(h.said).length, said: titleIn(h.said) }));
}

/** the fields found in a text, in its order; where two overlap the longer one stays */
export function marks(X: Needs, text: string): Mark[] {
  const names = [...new Set([...clients(X).map(c => c.name), ...X.crm.map(b => b.c)])].filter(Boolean),
    client = names.length ? new RegExp(`\\b(${names.map(plain).join("|")})\\b`, "g") : undefined,
    all = FIELDS.flatMap(f =>
      hits(f, text, f.id === "client" ? client : f.re).map(h => ({
        field: f.id,
        from: h.from,
        to: h.from + h.said.length,
        said: h.said.trim()
      }))
    ).sort((a, b) => a.from - b.from || b.to - a.to);
  let end = 0;
  return all.filter(m => {
    const free = m.from >= end;
    if (free) end = m.to;
    return free;
  });
}
/** every field with the values found, four at most */
export const found = (X: Needs, text: string) => {
  const all = marks(X, text);
  return FIELDS.map(f => ({
    ...f,
    values: [...new Set(all.filter(m => m.field === f.id).map(m => capital(m.said)))].slice(0, 4)
  }));
};
export const guessTitle = (X: Needs, text: string) => found(X, text).find(f => f.id === "title")?.values[0] ?? "";

export const labelOf = (id: string) => FIELDS.find(f => f.id === id)?.label ?? "";
export const wordsIn = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/* above this many a text speaks of the firm ("over 40 years of experience"), not of the person */
const FIRM_YEARS = 20;
/** the years a text asks of the person: the first said with the word experience, else the first said as a least ("5+ years in rail").
    They leave people out, so any other years (of a contract, of a project) ask for nothing */
function yearsIn(text: string) {
  const said = text.split(/[\n;]|[.!?]\s+(?=\p{Lu})/u).flatMap(line => {
    const y = yearsOf(line);
    return y && y.min < FIRM_YEARS ? [{ ...y, line }] : [];
  });
  const y = said.find(y => /exp[eé]rience|ervaring/i.test(y.line)) ?? said.find(y => /\+|least|min|more/i.test(y.said));
  const range = rangeIn(text);
  if (range) return range;
  return y && { min: y.min, max: y.max, from: y.said };
}

/** the places, languages, years and keywords of a text as a search, each with its own words; null when it has none, or years alone.
    `role`: the name of the role, the first of its keywords */
export function localSearch(text: string, role = ""): NewNeedSearch | null {
  const of = (id: string) => {
    const said = FIELDS.filter(f => f.id === id).flatMap(f => hits(f, text).map(h => h.said.trim()));
    return said.filter((w, i) => said.findIndex(x => same(x, w)) === i);
  };
  const s = readSearchForm({
    location: of("loc").map(w => ({ value: capital(w), from: w })),
    languages: of("lang").map(w => ({ value: capital(w), from: w })),
    anyLanguage: eitherSaid(text, of("lang")),
    years: yearsIn(text),
    keywords: [
      ...(role ? [{ concept: role, en: [role], from: "" }] : []),
      ...of("key").map(w => ({ concept: capital(w), en: [w.toLowerCase()], from: w }))
    ]
  });
  return s.location.length + s.languages.length + s.keywords.length ? s : null;
}
