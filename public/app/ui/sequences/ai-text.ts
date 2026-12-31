/* "Write with AI" on a step: the text goes to many, so it may say nothing of the one person it was tried on. The writing step is
   given stand-ins in place of the person, and what comes back is checked anyway: a value of the person becomes its variable, and a
   sentence holding a fact no variable says is left out. The person is told each change. */

import type { Person } from "../../../../src/screen-types.ts";

/** what is known of the person the text was tried on */
export type Tried = {
  first: string;
  name: string;
  role: string;
  company: string;
  city: string;
  /** past employers and titles, schools: facts no variable says */
  others: string[];
};

/** words a model copies as they are, where a text says something of a person or of the need */
const STAND = { first: "Zzfirst", role: "Zzrole", company: "Zzcompany", title: "Zztitle" } as const;
const VARIABLES: [string, string][] = Object.entries(STAND).map(([name, word]) => [word, `{${name}}`]);
const SAID: { [variable: string]: string } = {
  first: "First name",
  role: "Current role",
  company: "Current company"
};

/** what the step is sent in place of a person and of the need's title; nothing real of the person leaves */
export const asPerson = (client: string) => ({
  person: {
    name: STAND.first,
    first: STAND.first,
    current: `${STAND.role} at ${STAND.company}`,
    title: STAND.role,
    company: STAND.company,
    city: ""
  },
  need: { title: STAND.title, client }
});

/* a town by the names it goes by in the languages a message is written in */
const TOWNS = [
  ["brussels", "bruxelles", "brussel"],
  ["ghent", "gent", "gand"],
  ["antwerp", "antwerpen", "anvers"],
  ["bruges", "brugge"],
  ["leuven", "louvain"],
  ["liege", "luik"],
  ["mons", "bergen"],
  ["namur", "namen"],
  ["mechelen", "malines"],
  ["kortrijk", "courtrai"],
  ["ostend", "oostende", "ostende"],
  ["the hague", "den haag", "la haye"],
  ["london", "londres", "londen"],
  ["paris", "parijs"],
  ["cologne", "koln", "keulen"]
];
const LEGAL = /[ ,]+(sa|nv|bv|sas|sarl|srl|gmbh|ag|inc|llc|ltd|plc|group|groupe|groep)\.?$/i;

/** no case and no accent, one character for one, so that a place found in it is the same place in the text */
const fold = (s: string) => Array.from(s.normalize("NFC"), c => c.normalize("NFD")[0].toLowerCase()).join("");
/** the pattern of a value as whole words; "&" and its words are one */
const pattern = (value: string) =>
  new RegExp(
    `(?<![\\p{L}\\p{N}])${fold(value)
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
      .replace(/ (&|and|et|en) /g, " (?:&|and|et|en) ")
      .replace(/ /g, "\\s+")}(?![\\p{L}\\p{N}])`,
    "gu"
  );
/** the value as it may be written: whole, and a company without its legal form */
const forms = (value: string) => [...new Set([value, value.replace(LEGAL, "")])].filter(v => v.trim().length > 1);
const townsOf = (city: string) => {
  const name = fold(city.split(",")[0].replace(/ (area|region)$/i, "")).trim();
  return name ? (TOWNS.find(t => t.includes(name)) ?? [name]) : [];
};

/** every place `value` stands in `text`, put to `by`; what stood there is answered */
function put(text: string, value: string, by: string) {
  const plain = text.normalize("NFC"),
    found = [...fold(plain).matchAll(pattern(value))];
  let out = plain;
  for (const m of found.toReversed()) out = out.slice(0, m.index) + by + out.slice(m.index + m[0].length);
  return { out, was: found.map(m => plain.slice(m.index, m.index + m[0].length)) };
}

const YEARS = /\d+\s*\+?\s*(years?|yrs|ans|années|jaar|jaren)(?![\p{L}])/iu;

export function forEveryone(text: string, tried: Tried): { text: string; changed: string[] } {
  const changed: string[] = [];
  let out = text;
  /* the longest first: the whole name before the first name, the title before a word of it */
  const values: [string, "first" | "role" | "company"][] = [
    [tried.name, "first"],
    [tried.role, "role"],
    [tried.company, "company"],
    [tried.first, "first"]
  ];
  for (const [value, name] of values)
    for (const form of forms(value)) {
      const r = put(out, form, STAND[name]);
      out = r.out;
      for (const was of new Set(r.was)) changed.push(`“${was}” is now ${SAID[name]}`);
    }
  /* what no variable says takes its sentence with it */
  const last = tried.name.slice(tried.first.length).trim(),
    facts = [last, ...townsOf(tried.city), ...tried.others.flatMap(forms)].filter(v => v.length > 2),
    said = (sentence: string) => {
      for (const fact of facts) {
        const [was] = put(sentence, fact, "").was;
        if (was) return was;
      }
      return YEARS.exec(sentence)?.[0];
    };
  out = out
    .split("\n")
    .flatMap(line => {
      if (!line.trim()) return [line];
      const kept = line.split(/(?<=[.!?…])\s+/).filter(sentence => {
        const why = said(sentence);
        if (why) changed.push(`A sentence naming “${why}” was left out`);
        return !why;
      });
      return kept.length ? [kept.join(" ")] : [];
    })
    .join("\n");
  for (const [word, variable] of VARIABLES) out = out.replace(new RegExp(word, "gi"), variable);
  return { text: out.trim(), changed };
}

/** what the check looks for: the person the text is previewed on (`values`: their variables' values) */
export const triedOn = (
  p: Person | undefined,
  { first, role, company }: { [variable: string]: string },
  city: string
): Tried => ({
  first,
  role,
  company,
  city,
  name: p?.short ?? "",
  others: [
    ...(p?.positions?.slice(1) ?? []).flatMap(x => [x.company, x.title ?? ""]),
    ...(p?.education ?? []).map(e => e.school)
  ]
});
