import type { Needs, SearchField } from "../../../../src/screen-types.ts";
import { DET } from "../search/marks.ts";
import { placeEnd } from "../town-country.ts";
import { str } from "./base.ts";

const NAMED = /\bin ([A-Z][\p{L}-]+(?: [A-Z][\p{L}-]+)?)/gu;
/** the capitalised words after "in", each with where it stands: "Berlin" in "a planner in Berlin", but "Python" in "skilled in Python" too */
export const namedAfterIn = (text: string) =>
  [...text.matchAll(NAMED)].map(m => ({ said: m[1], from: m.index + m[0].length - m[1].length }));
/** the name of a place without its country: "Antwerp" of "Antwerp Area, Belgium" */
export const townOf = (place: unknown) =>
  str(place)
    .split(",")[0]
    .replace(/ Area$/, "");

const NUMBERS = "one two three four five six seven eight nine ten".split(" ");
/** the years a sentence says: a range ("8 to 12 years", "8-12 years", "between 5 and 10 years"), a most ("up to 5 years") or a least
    ("5+ years", "at least five years", "5 years"); `max` null is no most, `raw` the words with the "with" before them */
export function yearsOf(sentence: string) {
  const N = `\\b(\\d{1,2}|${NUMBERS.join("|")})`,
    YU = "\\s*(?:years?|yrs?|ans|jaar)\\b",
    XP = "(?:\\s+of experience|\\s+experience)?",
    say = (re: string) => sentence.match(new RegExp(`(?:\\b(?:with|of|and|avec|met|de)\\s+)?${re}`, "i"));
  const range = say(`(?:\\b(?:between|from)\\s+)?${N}\\s*(?:to|-|–|and|à|a)\\s*${N}\\s*\\+?${YU}${XP}`),
    most = range ? null : say(`\\b(?:up to|at most|max(?:imum)?\\.?|no more than|less than)\\s+${N}${YU}${XP}`),
    m =
      range ??
      most ??
      say(
        `(?:\\b(?:at least|minimum|min\\.?|over|more than)\\s+)?${N}\\s*\\+?\\s*(?:or more\\s+)?${YU}(?:\\s+or more)?${XP}`
      );
  if (!m) return null;
  const said = m.slice(1).map(n => NUMBERS.indexOf(n.toLowerCase()) + 1 || Number(n));
  return {
    min: most ? 0 : Math.min(...said),
    max: range || most ? Math.max(...said) : null,
    said: m[0].replace(/^\s*(?:with|of|and|avec|met|de)\s+/i, "").trim(),
    raw: m[0]
  };
}

/* only words that name a person who does a job, so "VP Sales" stays */
const SEVERAL =
  /((?:er|eur|or|ist|yst|ian|architect|consultant|accountant|assistant|agent|executive|representative|head|lead|clerk|nurse))s$/iu;
const jobOf = (title: string) => title.split(/\s+(?:of|for)\s/iu, 1)[0];
/** A title as one person has it: "Business analyst" for "Business analysts". The people search compares whole titles. The job is what
    stands before "of" or "for": "Heads of partners" is "Head of partners". */
export function oneOf(title: string) {
  const job = jobOf(title);
  return job.replace(SEVERAL, "$1") + title.slice(job.length);
}
/** The words of the sentence that oneOf read as this title: it may say it of several. */
export function asSaid(sentence: string, title: string) {
  const job = jobOf(title),
    at = sentence.toLowerCase().indexOf(`${job}s${title.slice(job.length)}`.toLowerCase());
  return at < 0 ? title : sentence.slice(at, at + title.length + 1);
}

/* The words that only ask, at the start of a sentence, in English, French and Dutch: never a title or a keyword. "search", "find" and
   "recherche" are asking words only before "for", an article or "me": "Search engineers" is a job. */
const ASKING = [
  "also|and|plus|i am|i'm|i’m|we are|we're|we’re|i|we|am|are|is|looking|searching|need|needs|want|wants|seeking|hiring|me|us|for|to|a|an|the|some|someone",
  "(?:search|find|look|seek|hire)(?= (?:for|me|us|a|an|the)\\b)",
  "je|nous|j'ai|j’ai|ai|cherche|cherchons|chercher|recherchons|recherche(?= (?:un|une|des|de)\\b)|besoin|d'un|d’un|d'une|d’une|de|des|un|une|le|la|les|voudrais|voulons|veux|trouver|pour",
  "ik|wij|zoek|zoeken|zoekt|op zoek naar|op|naar|zijn|een|het|nodig|wil|willen|vind|vinden|hebben"
].join("|");
const ASK_LEAD = new RegExp(`^(?:(?:${ASKING})(?![\\p{L}\\p{N}'’])[\\s,:]*)+`, "iu");

/* "no", "not", "without", "except": what follows one of them, up to the next comma or "and", is left out of the search. */
const LEFT_OUT =
  /(?<![\p{L}])(?:no|not|without|except|excluding|sans|pas de|hors|geen|zonder|behalve)\s+(?:(?:a|an|any|the|un|une|de|een)\s+)?([^,;.]+?)(?=\s*(?:[,;.]|$|\s(?:and|or|et|en)\s))/giu;

/* The sentence of a new search, read by rules (no AI). Only what the sentence says: a place, "N years" as the minimum,
 the languages named, the job title words before "in" or "with", every other part as a skill (when the skills list knows it) or a keyword. */
export function readSentence(X: Needs, text: unknown) {
  const LS = window.O01LISTS || {};
  const G = (id: string): Partial<SearchField> & { id: string; l: string; ic: string } =>
    X.groups.find(g => g.id === id) || { id, l: id, ic: "list-checks" };
  const said = str(text).replace(/\s+/g, " ").replace(ASK_LEAD, ""),
    left = [...said.matchAll(LEFT_OUT)].map(m => m[1].trim()),
    t = said.replace(LEFT_OUT, "").replace(/\s+([,;.])/g, "$1"),
    lo = t.toLowerCase(),
    wd = (w: string) =>
      new RegExp("(^|[^\\p{L}])" + w.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "($|[^\\p{L}])", "iu");
  const out: { [id: string]: string[] } = {},
    add = (id: string, raw: unknown) => {
      const v = str(raw);
      if (!v) return;
      out[id] = out[id] || [];
      if (!out[id].some(x => x.toLowerCase() === v.toLowerCase())) out[id].push(v);
    };
  let rest = t;
  const cut = (re: RegExp) => {
    rest = rest.replace(re, " , ");
  };
  /* the place: a name of the location list, else the capitalised word after "in" */
  const places = [...new Set((LS.loc?.values || []).map(x => townOf(x.v)).filter(x => x.length > 2))].sort(
    (a, b) => b.length - a.length
  );
  const listed = places.filter(n => wd(n).test(lo)),
    /* the longest name first, a town's country included: "Antwerp, Belgium" is one place, in Antwerp; "Ghent and Luxembourg" is two */
    found = (
      listed.length
        ? listed
        : namedAfterIn(t)
            .map(x => x.said)
            .slice(0, 1)
    )
      .map(n => {
        const from = lo.indexOf(n.toLowerCase());
        return { from, said: t.slice(from, placeEnd(t, from, from + n.length)) };
      })
      .sort((a, b) => b.said.length - a.said.length);
  const taken: { from: number; said: string }[] = [];
  for (const x of found)
    if (!taken.some(y => x.from < y.from + y.said.length && y.from < x.from + x.said.length)) taken.push(x);
  for (const { said: place } of taken.sort((a, b) => a.from - b.from)) {
    add("loc", place);
    cut(new RegExp("\\b(in|around|near|from|at)?\\s*" + place.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i"));
  }
  const years = yearsOf(t);
  if (years) rest = rest.replace(years.raw, " , ");
  /* languages: the words that say it ("speaks", "speaking", "fluent in") go with the language */
  (LS.lang?.values || [])
    .map(x => str(x.v))
    .filter(Boolean)
    .forEach(n => {
      const short = n.split(" - ")[0];
      if (wd(short).test(lo)) {
        add("lang", short);
        cut(new RegExp("\\b(?:(?:speaks|speaking|speak|fluent in|fluent)\\s+)?" + short + "\\b", "i"));
      }
    });
  /* industries and skills: the patterns of the sentence detector of New search (search/marks.ts: field 3 Industry, field 5 Skills). One vocabulary. */
  const DETS: [number, string][] = [
    [3, "ind"],
    [5, "skills"]
  ];
  DETS.forEach(([fi, id]) => {
    const d = DET[fi];
    if (!d || !(d[2] instanceof RegExp)) return;
    const re = new RegExp(d[2].source, d[2].flags.includes("g") ? d[2].flags : d[2].flags + "g");
    for (const m of t.matchAll(re)) {
      if (!m[0]) continue;
      const v = m[0].trim();
      add(id, v);
      cut(new RegExp("\\b" + v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b", "i"));
    }
  });
  /* job title: the words before " in " or " with " (or before the first comma) */
  const head = rest.split(",")[0],
    tm = head.match(/^\s*(.+?)\s+(in|with|who|having|for)\b/i),
    title = str(tm ? tm[1] : head).replace(/^(an?|the)\s+/i, "");
  if (title && !/^\d/.test(title)) {
    add("titles", oneOf(title));
    rest = rest.replace(title, " , ");
  }
  /* every other part: a skill when the skills list or the seed knows it, else a keyword */
  const known = new Set([
    ...(LS.skills?.values || []).map(x => str(x.v || x).toLowerCase()),
    ...[...(G("skills").sug || []), ...(G("skills").inc || [])].map(x => x.toLowerCase())
  ]);
  rest
    .split(/,|\band\b|\bor\b|;/i)
    .map(x =>
      str(x)
        .replace(/^(in|with|of|on|at|for|who|has|have|having|experience|skills?)\b\s*/i, "")
        .replace(/^(in|with|of|on|at)\b\s*/i, "")
        .replace(/\s*(experience)$/i, "")
    )
    .filter(x => x.length > 1 && !/^(and|or|with|in|years?)$/i.test(x))
    .forEach(x => {
      add(known.has(x.toLowerCase()) ? "skills" : "key", x);
    });
  /* what was left out goes where a value of its kind would: a place, a language, else a keyword */
  const langs = (LS.lang?.values || []).map(x => str(x.v).split(" - ")[0].toLowerCase()),
    gone: { [id: string]: string[] } = {};
  for (const word of left) {
    const low = word.toLowerCase(),
      id = places.some(n => n.toLowerCase() === low) ? "loc" : langs.includes(low) ? "lang" : "key";
    gone[id] = [...(gone[id] ?? []), word];
  }
  const crit = ["titles", "loc", "years", "ind", "lang", "skills", "key"]
    .filter(id => (id === "years" ? years : out[id] || gone[id]))
    .map(id => {
      const g = G(id);
      if (id !== "years" || !years) return { id, l: g.l, ic: g.ic, inc: out[id] ?? [], exc: gone[id] ?? [] };
      const { min, max, said } = years;
      return {
        id,
        l: g.l,
        ic: g.ic,
        inc: [max == null ? `${min} years or more` : min === 0 ? `up to ${max} years` : `${min} to ${max} years`],
        exc: [],
        range: [min, max ?? Math.max(min, g.max || 30)],
        said
      };
    });
  return crit;
}
