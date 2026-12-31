/* The queue of a page that holds its own documents (the demo, a trial): the same lines as the server's, worked out from the
   sequences on screen, and its actions written on their records. Nothing here asks the server or sends anything. */
import type { Queue, QueueItem } from "../../../../src/contracts/sequence-queue.ts";
import type { App } from "../../../../src/screen-types.ts";
import { LIMITS } from "../sequence-figures.ts";
import { SEQ } from "../screen-sequences.ts";
import { APPSENDING } from "../words.ts";
import type { Run } from "./types.ts";

/** the record of a person, with what the queue writes on it */
type Held = Run & {
  at?: { step: number; day: string; by: null; on: string };
  ok?: { step: number; by: null; at: string };
};

const dayIn = (at: Date) => at.toLocaleDateString("en-CA", { timeZone: APPSENDING.zone });
const plus = (day: string, n: number) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10);

export function queueHere(K: App, days: number): Queue {
  const today = dayIn(new Date()),
    last = plus(today, days - 1),
    items: QueueItem[] = [];
  let after = 0;
  for (const s of SEQ.Q.seqs ?? []) {
    if (s.state !== "active" || SEQ.needClosed(K, s)) continue;
    for (const p of SEQ.people(K, s)) {
      const w = SEQ.where(K, s, p),
        step = s.steps[w.done];
      if (SEQ.stopped(w) || !step) continue;
      const run: Held = SEQ.runOf(K, s, p) ?? {},
        company = SEQ.keptOf(K, s, p),
        values = SEQ.valuesFor(K, s, p),
        moved = run.at?.step === w.done ? run.at : null,
        planned = moved?.day ?? w.day ?? today,
        day = planned < today ? today : planned;
      if (day > last) {
        after += 1;
        continue;
      }
      items.push({
        seq: s.id,
        sequence: s.name,
        person: String(p.id),
        name: p.short,
        step: w.done,
        ch: step.ch,
        day,
        subject: SEQ.fill(step.subj ?? "", values),
        text: SEQ.fill(step.b, values),
        why: company
          ? "works at a company the agency does not recruit from"
          : step.cond && run.accepted !== true
            ? "waiting for the invitation to be accepted"
            : null,
        checked: run.ok?.step === w.done ? { by: null, at: run.ok.at } : null,
        moved: moved ? { day: moved.day, by: null, on: moved.on } : null
      });
    }
  }
  items.sort((a, b) => a.day.localeCompare(b.day) || a.name.localeCompare(b.name));
  return {
    zone: APPSENDING.zone,
    today,
    days,
    live: false,
    byService: false,
    limits: { ...LIMITS },
    items,
    later: after
  };
}

/** "move", "check" or "stop" on the page's own record, as the server would write it */
export function actHere(
  action: "move" | "check" | "stop",
  body: { seq?: string; person?: string; step?: number; day?: string | null; checked?: boolean }
) {
  const { runs } = SEQ.Q.D,
    seq = body.seq ?? "",
    person = body.person ?? "";
  runs[seq] ??= {};
  runs[seq][person] ??= { steps: {} };
  const run: Held = runs[seq][person],
    step = body.step ?? 0,
    at = new Date().toISOString();
  if (action === "stop") run.stopped = true;
  else if (action === "check") {
    if (body.checked) run.ok = { step, by: null, at };
    else delete run.ok;
  } else if (body.day) run.at = { step, day: body.day, by: null, on: at };
  else delete run.at;
}
