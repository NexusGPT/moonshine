/* What the text says and no AI turned into criteria: each line of it is a criterion of the list at once, in the group its words give,
   with the line as its quote, and "To check" until it is opened. A question the reading wrote is a question for the call. One removed by
   hand stays removed, and one the person changed stays as they left it. */
import type { NewNeedCriterion } from "../../../../src/screen-types-answers.ts";
import { rows } from "./clarify.ts";
import { factsIn } from "./facts-in.ts";
import { S } from "./state.ts";
import { localSearch } from "./text.ts";
import type { Filled } from "./types.ts";
import { even, weigh } from "./weights.ts";

const FILLED = ["place", "contract", "onsite", "salary"] as const;
const START = 15;
/* a line read before, not changed or answered since: it goes with the text it came from */
const passing = (c: NewNeedCriterion) => /^[tf]\d+$/.test(c.id) && !c.isNew && !S.answers[c.name]?.trim();
const nice = (line: string) => /\b(ideally|nice to have|plus|preferred|bonus)\b/i.test(line);
const onCall = (line: string) => /\b(notice|available|availability|start date)\b/i.test(line);
const years = (line: string) => /\byears?\b/i.test(line);

/** the facts the text states go into the empty ones; one taken back by hand is not filled again */
function fillFacts() {
  const said = { ...factsIn(S.jd), place: localSearch(S.jd)?.location[0]?.value },
    free = (id: Filled) => !S.dropped.includes(`fact:${id}`) && !(id === "place" ? S.place : S.facts[id]);
  for (const id of FILLED) {
    const value = said[id];
    if (!value || !free(id)) continue;
    if (id === "place") S.place = value;
    else S.facts = { ...S.facts, [id]: value };
    S.fromText = { ...S.fromText, [id]: true };
  }
}
/** a fact the text filled is emptied again */
export function unfill(id: Filled) {
  if (id === "place") S.place = null;
  else S.facts = { ...S.facts, [id]: "" };
  S.dropped = [...S.dropped, `fact:${id}`];
  S.fromText = { ...S.fromText, [id]: false };
}

export function takeFromText() {
  fillFacts();
  const gone = new Set(S.dropped),
    had = S.ac.length + S.calls.length;
  S.ac = S.ac.filter(c => !passing(c));
  S.calls = S.calls.filter(c => !passing(c));
  const range = S.ac.some(c => c.id === "years"),
    taken = new Set([...S.ac, ...S.calls].map(c => c.id));
  let n = 0;
  const id = (start: "t" | "f"): string => (taken.has(`${start}${++n}`) ? id(start) : `${start}${n}`);
  for (const line of rows(S)) {
    if (!("suggestion" in line) || gone.has(line.name) || (range && years(line.name))) continue;
    const c: NewNeedCriterion = {
      id: id("t"),
      name: line.name,
      def: line.name,
      must: !nice(line.name),
      drafted: true,
      what: "",
      quote: line.name,
      origin: "stated"
    };
    if (onCall(line.name)) S.calls.push({ ...c, must: false, callMust: false });
    else {
      S.ac.push(c);
      if (!c.must) weigh(c.id, START);
    }
  }
  for (const q of S.followUps)
    if (!gone.has(q.text) && !S.calls.some(c => c.name === q.text))
      S.calls.push({ id: id("f"), name: q.text, def: q.text, must: false, drafted: true, callMust: false });
  if (had !== S.ac.length + S.calls.length) even();
}
