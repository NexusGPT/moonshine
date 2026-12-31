/* The days and hours of the sends, in the zone of the sending hours, and how they are said. */
import { notReady } from "../not-connected.ts";
import {
  clockText,
  dayIn as windowDay,
  firstDay,
  nextMoment,
  runsOn,
  weekText,
  windowOf
} from "../../../../src/contracts/sending.ts";
import { clockOf } from "../../../../src/zone-clock.ts";
import { dayAfter, dayIn, sendTime } from "../sequence-figures.ts";
import type { APPSENDING, APPSERVICE } from "../words.ts";
import type { Seq } from "./types.ts";

const clockIn = (t: Date, zone: string) => {
  const c = clockOf(t, zone);
  return clockText(c.getUTCHours() * 60 + c.getUTCMinutes());
};

export function sendingTimes(sending: typeof APPSENDING, service: typeof APPSERVICE, now: () => Date) {
  const team = { start: sending.start, end: sending.end, time_zone: sending.zone };
  const plan = () => sendTime(sending, now()),
    dayNow = () => dayIn(sending.zone)(now());
  type Sched = Pick<Seq, "rules" | "schedule">;
  /* a message takes ten minutes to go at the soonest, as sendTime says it */
  const nextFor = (s: Sched) => nextMoment(new Date(now().getTime() + 6e5), windowOf(s, team));
  const dayWord = (day: string, today: string) =>
    day === today
      ? "Today"
      : day === dayAfter(today, 1)
        ? "Tomorrow"
        : new Date(day).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  /** the first day something can still go: today, or the next one once today's hours are over */
  const dueDay = (s?: Sched) => {
    const next = s && nextFor(s);
    return next ? windowDay(next, windowOf(s, team).zone) : dayAfter(dayNow(), plan().day === "Today" ? 0 : 1);
  };
  /** the day and hour a planned step goes: what is due by now goes in what is left of the hours, else at the next they open */
  const goesAt = (day: string, s?: Sched) => {
    if (!s?.schedule)
      return day <= dueDay(s) ? (s ? goesFirst(s) : plan().l) : `${dayWord(day, dayNow())} ${sending.start}`;
    const w = windowOf(s, team);
    if (day <= dueDay(s)) return goesFirst(s);
    const open = firstDay(day, w),
      from = runsOn(open, w)[0]?.[0];
    return from === undefined ? "No sending hours" : `${dayWord(open, windowDay(now(), w.zone))} ${clockText(from)}`;
  };
  /** "Today 15:40" is said as "15:40", "Tomorrow 09:00" as "09:00 tomorrow" */
  const clock = (v: string) => v.replace(/^Today /, "").replace(/^Tomorrow (.*)$/, "$1 tomorrow");
  /** when the next send of today or tomorrow goes, from what is due on each of `days` (figuresOf: today is the eighth); "" with nothing due */
  const nextAt = ({ due, days }: { due: number[]; days: string[] }) => {
    const i = [7, 8].find(x => due[x]);
    return i ? `next at ${clock(goesAt(days[i]))}` : "";
  };
  const goesFirst = (s: Sched) => {
    const w = windowOf(s, team),
      next = nextFor(s);
    return next
      ? `${dayWord(windowDay(next, w.zone), windowDay(now(), w.zone))} ${clockIn(next, w.zone)}`
      : "No sending hours";
  };
  /* the screen says "dry run" of a step to come only when the messaging connection sends dry runs (words.ts APPSERVICE.live
     false), and one is connected; sending for real, or not known: queued, the next run sends it */
  const dryRuns = () => !notReady("messaging") && service?.live === false,
    dryNote = () => (dryRuns() ? ", dry run" : "");
  /** where a message to come goes from, and when; in dry run, that it does not go */
  const goesFrom = (account: string, when: string) =>
    `${dryRuns() ? "Not sent: dry run. Would go" : "Goes"} from your ${account} ${when}`;
  const firstStep = (s: Sched = {}) => {
    const when = goesFirst(s)
      .replace(/^To/, "to")
      .replace(/ (?=\S+$)/, " from ");
    return dryRuns()
      ? `Step 1 goes ${when} in dry run. Nothing is sent.`
      : `Queued: the next run sends step 1, ${when}.`;
  };
  /** a rule of a sequence, each with its own default when the saved list is short (server/app/schedule/sequences.ts ruleOn) */
  const rule = (s: Pick<Seq, "rules">, k: number) => s.rules?.[k] ?? [true, true, true, false][k];
  /** the sending hours of a sequence: its own week, else the team's as its rule "Weekdays only" has them */
  const hours = (s: Sched) => {
    const w = windowOf(s, team),
      place = w.zone === sending.zone ? sending.place : w.zone.slice(w.zone.lastIndexOf("/") + 1).replaceAll("_", " ");
    const days = w.own ? weekText(w) : `${rule(s, 1) ? "Weekdays" : "Every day"}, ${sending.start} to ${sending.end}`;
    return `${days}, ${place} time`;
  };
  return { plan, dueDay, goesAt, clock, nextAt, goesFirst, dryRuns, dryNote, goesFrom, firstStep, rule, hours };
}
