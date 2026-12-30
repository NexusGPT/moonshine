/* The card "What matters for this hire?": how each line is assessed, by a must-have, by a weight, or by a question kept for the first call.
   With no live reader it offers short excerpts of the text word for word; nothing enters the assessment until the person decides. */
import type { NewNeedCriterion, NewNeedFollowUp } from "../../../../src/screen-types-answers.ts";
import { type Said, nothingConnected, notReady } from "../not-connected.ts";
import { searchScores } from "../search-score.ts";
import type { State } from "./types.ts";

export const CHOICES = [
  { value: "must", label: "Must-have" },
  { value: "important", label: "Important" },
  { value: "nice", label: "Nice-to-have" },
  { value: "callMust", label: "Must-have · ask on call" },
  { value: "call", label: "Ask on call" }
];
/** a line of the text the person has not decided on yet */
type Excerpt = { name: string; suggestion: true };
export type Line = NewNeedCriterion | Excerpt;
type Assessed = Pick<
  State,
  "jd" | "ai" | "autoRead" | "aiSample" | "ac" | "calls" | "w" | "pick" | "undo" | "dtouch" | "wby"
>;

const key = (text: string) => text.trim().toLowerCase();
const tier = (c: NewNeedCriterion) => (c.must ? "must" : c.priority || "scored");
const isExcerpt = (c: Line): c is Excerpt => "suggestion" in c;

const bullet = (line = "") => "•*-".includes(line.trim()[0] ?? " ");
/** a text without its headings: a line right over a list names the list, and asks nothing itself */
const withoutHeadings = (text: string) =>
  text
    .split("\n")
    .filter(line => line.trim())
    .filter((line, i, all) => bullet(line) || !bullet(all[i + 1]))
    .join("\n");
function excerpts(text: string) {
  return [
    ...new Set(
      withoutHeadings(text)
        .split(/(?:[.!?;]+\s+|\n+|,\s+)/)
        .map(line => line.replace(/^[•*\s-]+|[.!?\s]+$/g, ""))
        .filter(
          line =>
            line.length >= 3 &&
            line.length <= 120 &&
            !/\b(no .+ required|not required|not necessary|no need for)\b/i.test(line) &&
            /\b(must|required|preferred|experience|years?|notice|available|availability|fluent|french|english|dutch|remote|hybrid|on.site|essential|mandatory|minimum|plus|ideally)\b/i.test(
              line
            )
        )
    )
  ].slice(0, 6);
}
const NOT_READ = "No AI read this text.";
/** what the page says over criteria that no AI drafted, with none connected or one that did not answer: they are words found in the text,
    not what it asks for */
export function notRead({ jd, ai }: Pick<Assessed, "jd" | "ai">): Said | null {
  if (!jd.trim()) return null;
  const none = nothingConnected("ai-steps"),
    words = `${NOT_READ} Only simple words were found in it, so requirements may be missing: check them by hand.`,
    said = { tone: "warn", lead: NOT_READ, words } as const;
  if (none) return { ...none, ...said, words: none.act ? words : `${words} An administrator connects an AI.` };
  return ai === "fail" ? { icon: "info", ...said } : null;
}
/** no AI reads the text, or one was connected over the page and was not asked to yet: the excerpts stay */
const unread = (s: Assessed) => notReady("ai-steps") || (!s.ai && s.autoRead === s.jd);
export function rows(s: Assessed): Line[] {
  const list: Line[] = [...s.ac, ...s.calls],
    names = new Set(list.map(c => key(c.name)));
  if ((s.aiSample && s.ai === "ok") || s.ai === "fail" || unread(s))
    for (const name of excerpts(s.jd))
      if (!names.has(key(name))) {
        list.push({ name, suggestion: true });
        names.add(key(name));
      }
  return list;
}
export const held = (s: Assessed, name: string) => rows(s).some(c => key(c.name) === key(name));
/** what is chosen for a line now: "" for one not decided on, "scored" for one with a weight but no priority */
export function chosen(s: Assessed, c: Line) {
  if (isExcerpt(c)) return "";
  return s.calls.includes(c) ? (c.callMust ? "callMust" : "call") : tier(c);
}

/** puts a line where the choice says. `normalize` brings the weights back to 100. */
export function decide(s: Assessed, line: Line | undefined, choice: string, normalize: () => void) {
  if (!line?.name.trim() || ![...CHOICES.map(o => o.value), "remove"].includes(choice)) return;
  const c: NewNeedCriterion = isExcerpt(line)
    ? { name: line.name.trim(), def: line.name.trim(), isNew: true, id: "" }
    : line;
  if (!c.id) {
    let i = 1;
    while ([...s.ac, ...s.calls].some(x => x.id === `q${i}`)) i++;
    c.id = `q${i}`;
  }
  const wasScored = s.ac.includes(c) && !c.must;
  /* a choice of the person: the next reading keeps it */
  c.isNew = true;
  s.calls = s.calls.filter(x => x !== c);
  if (choice === "call" || choice === "callMust" || choice === "remove") {
    s.ac = s.ac.filter(x => x !== c);
    if (choice !== "remove") {
      c.callMust = choice === "callMust";
      s.calls.push(c);
    }
  } else {
    delete c.callMust;
    if (!s.ac.includes(c)) s.ac.push(c);
    c.must = choice === "must";
    c.priority = choice;
  }
  const scored = choice === "important" || choice === "nice";
  if (scored) {
    const peers = s.ac.filter(x => !x.must && x !== c),
      total = peers.reduce((sum, x) => sum + (s.w[x.id] || 0), 0),
      units = peers.reduce((sum, x) => sum + (tier(x) === "important" ? 2 : 1), 0);
    s.w[c.id] = (total && units ? total / units : 1) * (choice === "important" ? 2 : 1);
  } else delete s.w[c.id];
  if (wasScored || scored) normalize();
  s.undo = null;
  /* other weights undo what the pairs taught; what was said of each person alone still holds */
  const old = s.pick;
  s.pick = old?.reviews?.length ? { list: [], reviews: old.reviews, applied: old.applied || 0 } : null;
  s.dtouch = true;
  s.wby = "hand";
}

/* where the people search scores the people, the mark beside the line says it all */
const effect = (s: Assessed, c: NewNeedCriterion) =>
  searchScores() ? "" : c.must ? "Only a clear mismatch rules someone out" : `Scored · ${s.w[c.id] ?? 0}%`;
/** the line under a name: until the person chose, a question that helps to choose; then, or with nothing to ask, what the choice does */
export function question(s: Assessed, c: Line) {
  if (!isExcerpt(c)) {
    if (s.calls.includes(c)) return "For the first call · kept out of scoring";
    if (c.priority && c.isNew) return effect(s, c);
  }
  if (/\b(notice|available|availability|start date)\b/i.test(c.name)) return "Can you confirm this on the first call?";
  if (/\byears?\b/i.test(c.name)) return "Would you consider someone outside this range?";
  if (/\b(french|dutch|english|languages?)\b/i.test(c.name)) return "Does the profile need to show this language?";
  if (/\b(hybrid|remote|on.site)\b/i.test(c.name)) return "Is the working arrangement flexible?";
  if (isExcerpt(c)) return "From the description · how important is this?";
  return c.origin === "assumed" ? "Suggested by the reader · does the hiring team require this?" : effect(s, c);
}
/** the questions of a reading, five at most; one asked before keeps its answer */
export function questions(before: NewNeedFollowUp[], incoming: unknown): NewNeedFollowUp[] {
  const said = Array.isArray(incoming) ? incoming.filter(q => typeof q === "string" && q.trim()) : [];
  return [...new Set(said)].slice(0, 5).map(text => ({
    text,
    answer: before.find(q => q.text === text)?.answer || ""
  }));
}
