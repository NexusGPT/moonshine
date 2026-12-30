/* What the sequences job recorded of a sequence's steps, and what a person says of one that is never sent again by itself. */
import type { Person } from "../../../../src/screen-types.ts";
import { stopped } from "./said.ts";
import type { Run, Runs, Seq, Where } from "./types.ts";

/** every step the job recorded, step by step; `by` gives the person of an id */
export const recordsOf = (runs: Runs[string], by: Map<string, Person>) =>
  Object.entries(runs)
    .flatMap(([id, run]) => {
      const p = by.get(id);
      return p ? Object.entries(run.steps || {}).map(([i, r]) => ({ p, i: +i, r })) : [];
    })
    .sort((a, b) => a.i - b.i || String(a.r.at).localeCompare(String(b.r.at)));

/** the step of a person that waits for a word of somebody, since it is never sent again by itself: it failed, or it may have gone (a later
 *  run of the job found it without an answer, and holds the person for it) */
export const toSettle = (R: Run | undefined) => {
  if (R?.stopped) return null;
  for (const [i, x] of Object.entries(R?.steps ?? {}))
    if (x.by === "timer" && (x.failed || (x.dry === undefined && R?.held)))
      return { i: Number(i), on: x.on, failed: !!x.failed };
  return null;
};

/** what a person says of that step, in the page's copy as the server will write it: that it went, or to send it again. Gives the step's number. */
export const settleStep = (s: Pick<Seq, "sent">, R: Run | undefined, how: "went" | "again") => {
  const x = toSettle(R);
  if (!R?.steps || !x) return 0;
  R.settled = { [x.i]: { how, on: x.on } };
  if (how === "went") {
    R.steps[x.i].dry = false;
    s.sent += 1;
  } else delete R.steps[x.i];
  delete R.held;
  return x.i + 1;
};

/** the filters of the people of a sequence; `due` is the next day that sends */
export const filtersOf = (due: () => string): { [filter: string]: (w: Where) => boolean } => ({
  all: () => true,
  due: w => !!w.day && w.day <= due(),
  wait: w => /Waiting/.test(w.st),
  stop: stopped
});
