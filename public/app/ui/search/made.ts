/* How a saved search was made: the way its window opens on, and what was typed for it. */
import type { Need, Search } from "../../../../src/screen-types.ts";
import type { Way } from "./pane.tsx";
import { SR } from "./state.ts";
import type { SearchValue } from "./values.ts";

const SENTENCE = ["sentence", "file", "jd", "wizard"];

export function madeWith(it: Search | null | undefined, need: Need | null | undefined) {
  const way = it?.way ?? "",
    /* the first search of a new need holds its sentence on the need */
    own = SENTENCE.includes(way) && !it?.text ? need?.searchSay : it?.text,
    say = SENTENCE.includes(way) ? (own ?? "") : "",
    opens: Way = way === "similar" ? "similar" : way === "boolean" ? "boolean" : say ? "say" : "manual";
  if (opens === "similar" && it?.seeds?.length) {
    /* the profiles it copies, as the window of a draft reads them (similar.ts spKey "new") */
    const r = SR();
    r.sim = {
      ...r.sim,
      new: { seeds: structuredClone(it.seeds), ed: {}, off: {}, depth: it.depth ?? 4, max: it.max ?? 100 }
    };
  }
  return {
    opens,
    said: {
      say,
      brief: say && way === "wizard" ? (need?.searchBrief ?? null) : null
    },
    expr: opens === "boolean" ? (it?.text ?? "") : ""
  };
}

/** the sentence typed in the window of a saved search is kept with it */
export function keepSaid(it: Search | null | undefined, v: SearchValue) {
  if (it && v.say != null && SENTENCE.includes(it.way ?? "")) it.text = v.say;
}
