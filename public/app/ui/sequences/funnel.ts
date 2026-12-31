/* Where the people of some sequences are lost, from being added to the interview. Each person counts once, by one rule for
   the band and for the line of the list: who answered, inside the chosen period. What left and what was a practice run are the
   server's counts per step (figures.ts); a sample sequence has no record, so it keeps the figures it holds. "Booked" is never
   recorded, so no step of it is shown, and "Interested" only where the messaging service read an answer so.
   It reads the screen through `Reads`, so that a test can count without one. */
import type { StepFigures } from "../../../../src/contracts/sequence-queue.ts";
import type { Person } from "../../../../src/screen-types.ts";
import { answered } from "../sequence-figures.ts";
import type { Run, Seq } from "./types.ts";

/** `P`: a person of the app; a test counts with less of one */
export type Reads<P = Person> = {
  people(s: Seq): P[];
  runOf(s: Seq, p: P): Run | undefined;
  /** the job's records are what counts: a sample sequence without any keeps its own figures */
  ran(s: Seq): boolean;
  replied(s: Seq): number;
  interviewed(p: P): boolean;
};
export type Counts = Map<string, StepFigures[]>;
export type Stage = "added" | "contacted" | "replied" | "interested" | "interview";
export type Of<P = Person> = { s: Seq; p: P };
type Tones = { kl: number; kp: number; ke: number };
export type Funnel<P = Person> = {
  stages: { name: Stage; n: number; by: Tones; who: Of<P>[] }[];
  /** how many of the contacted are practice runs: nothing left for them */
  practised: number;
};
export const TONES = ["kl", "kp", "ke"] as const;
/** the days a period goes back; 0 is all of it */
export type Period = 7 | 30 | 0;

const TONE: { [ch: string]: "kl" | "kp" | "ke" } = { inv: "kl", msg: "kl", inm: "kp", out: "ke" };
export const toneOf = (ch: string) => TONE[ch] ?? "kl";

/** how a step's send count reads: what left for real, else what a practice run would have sent */
export const gone = (x: StepFigures | undefined) => ({
  n: x?.sent || x?.practised || 0,
  practice: !x?.sent && !!x?.practised
});

/** the counts of a page's own documents, by the server's rule, for a page the server does not read for */
export function countsHere(list: Seq[], runs: { [s: string]: { [p: string]: Run } }, from: string): Counts {
  return new Map(
    list.map(s => {
      const all = Object.values(runs[s.id] ?? {});
      return [
        s.id,
        s.steps.map((step, i) => {
          const here = all.flatMap(r => {
              const x = r.steps?.[i];
              return x && (!from || String(x.on ?? "").slice(0, 10) >= from) ? [{ r, x }] : [];
            }),
            sent = here.filter(({ x }) => x.dry === false && !x.failed && !x.skipped && !x.already);
          return {
            i,
            ch: step.ch,
            sent: sent.length,
            practised: here.filter(({ x }) => x.dry === true && !x.failed).length,
            accepted: 0,
            replied: here.filter(({ r }) => answered(r) && !r.steps?.[i + 1]).length,
            interested: here.filter(({ r }) => r.interested && !r.steps?.[i + 1]).length,
            booked: null,
            failed: here.filter(({ x }) => !!x.failed).length,
            waiting: 0
          };
        })
      ];
    })
  );
}
const went = (r: Run | undefined) => Object.values(r?.steps ?? {}).filter(x => x.on && !x.failed && !x.skipped);
/** inside the period by the day of the first message; who has none of ours has no day, and counts in every period */
const inside = (r: Run | undefined, period: Period, now: number) => {
  const first = Math.min(...went(r).map(x => Date.parse(x.on ?? "")));
  return !period || !Number.isFinite(first) || first >= now - period * 864e5;
};
/** the people of a sequence who answered, inside the period */
export const answeredIn = <P>(reads: Reads<P>, s: Seq, period: Period, now = Date.now()) =>
  reads.people(s).filter(p => {
    const r = reads.runOf(s, p);
    return answered(r) && inside(r, period, now);
  });
/** how many answered: the band and the line of the list both ask here */
export function repliedIn<P>(reads: Reads<P>, s: Seq, period: Period, now = Date.now()) {
  return reads.ran(s) && reads.people(s).length ? answeredIn(reads, s, period, now).length : reads.replied(s);
}

/** how many we wrote to inside the period, a practice run too; a sample sequence without records keeps its own figure */
export function contactedIn<P>(reads: Reads<P>, s: Seq, period: Period, now = Date.now()) {
  if (!reads.ran(s) || !reads.people(s).length) return Math.min(s.people, s.sent);
  return reads.people(s).filter(p => {
    const r = reads.runOf(s, p);
    return went(r).length > 0 && inside(r, period, now);
  }).length;
}
/** the reply rate: who answered, of those contacted; null while nobody was. One who answered before we wrote is among the
    replies, so the share stops at the whole */
export function rateIn<P>(reads: Reads<P>, s: Seq, period: Period, now = Date.now()) {
  const of = contactedIn(reads, s, period, now);
  return of ? Math.min(100, Math.round((repliedIn(reads, s, period, now) / of) * 100)) : null;
}

export function funnelOf<P>(
  reads: Reads<P>,
  list: Seq[],
  counts: Counts | null,
  period: Period,
  now = Date.now()
): Funnel<P> {
  const names: Stage[] = ["added", "contacted", "replied", "interested", "interview"],
    stages = names.map((name): Funnel<P>["stages"][number] => ({ name, n: 0, by: { kl: 0, kp: 0, ke: 0 }, who: [] })),
    add = (i: number, tone: "kl" | "kp" | "ke", n: number) => {
      stages[i].n += n;
      stages[i].by[tone] += n;
    };
  let practised = 0;
  for (const s of list) {
    const tone = toneOf(s.steps[0]?.ch ?? "msg"),
      people = reads.people(s);
    add(0, tone, s.people);
    add(1, tone, contactedIn(reads, s, period, now));
    add(2, tone, repliedIn(reads, s, period, now));
    /* a sample sequence without a record has its figures and nothing else */
    if (!people.length || !reads.ran(s)) continue;
    for (const x of counts?.get(s.id) ?? []) add(3, toneOf(x.ch), x.interested);
    for (const p of people) {
      const r = reads.runOf(s, p),
        here = inside(r, period, now),
        replied = here && answered(r),
        written = here && went(r).length > 0,
        interview = replied && reads.interviewed(p),
        hit = [here, written, replied, false, interview];
      hit.forEach((is, i) => {
        if (is) stages[i].who.push({ s, p });
      });
      if (interview) add(4, tone, 1);
      if (written && went(r).every(x => x.dry === true)) practised += 1;
    }
  }
  return { stages: stages.filter(x => x.name !== "interested" || x.n > 0), practised };
}
