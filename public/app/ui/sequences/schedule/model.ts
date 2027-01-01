/* The Rules tab's draft of one sequence's schedule, what it saves, and what a save would change, worked out from the same window
   the sequences job reads (src/contracts/sending.ts). Pure. */
import {
  clockText,
  dayIn,
  joined,
  nextMoment,
  type Scheduled,
  type SendingSchedule,
  type SendWindow,
  scheduleOf,
  type Span,
  type TeamHours,
  weekText,
  windowOf
} from "../../../../../src/contracts/sending.ts";
import { clockOf, timeOf } from "../../../../../src/zone-clock.ts";

export type Draft = {
  /** null: the team's hours */
  week: Span[][] | null;
  zone: string;
  perDay: number | null;
  newPerDay: number | null;
  skipDays: number | null;
  daysOff: string[];
  /** the old "Weekdays only" (rules[1]): while the team's hours apply, Saturday and Sunday are closed */
  weekdays: boolean;
  /** "Ask me before each send" (rules[3]) */
  ask: boolean;
};

const skipByRule = (s: Scheduled) => ((s.rules?.[2] ?? true) ? 90 : null);

export function draftOf(s: Scheduled, team: TeamHours): Draft {
  const own = scheduleOf(s);
  return {
    week: own?.week ?? null,
    zone: own?.timeZone ?? team.time_zone,
    perDay: own?.perDay ?? null,
    newPerDay: own?.newPerDay ?? null,
    skipDays: own?.skipDays !== undefined ? own.skipDays : skipByRule(s),
    daysOff: [...(own?.daysOff ?? [])].sort(),
    weekdays: s.rules?.[1] ?? true,
    ask: s.rules?.[3] ?? false
  };
}

/** what a sequence keeps for this draft: only what differs from having no schedule; undefined when nothing does */
export function scheduleFrom(d: Draft, s: Scheduled, team: TeamHours): SendingSchedule | undefined {
  const out: SendingSchedule = {
    ...(d.week ? { week: d.week } : {}),
    ...(d.zone !== team.time_zone ? { timeZone: d.zone } : {}),
    ...(d.perDay ? { perDay: d.perDay } : {}),
    ...(d.newPerDay ? { newPerDay: d.newPerDay } : {}),
    ...(d.skipDays !== skipByRule(s) ? { skipDays: d.skipDays } : {}),
    ...(d.daysOff.length ? { daysOff: d.daysOff } : {})
  };
  return Object.keys(out).length ? out : undefined;
}

export const windowFor = (d: Draft, s: Scheduled, team: TeamHours) =>
  windowOf({ rules: rulesOf(d, s), schedule: scheduleFrom(d, s, team) }, team);

/** the sequence's rules as a save of this draft writes them (screen-sequences.ts setSending): stop on a reply, weekdays only, skip
    the contacted, ask first; skipDays of the schedule stands over the third */
export const rulesOf = (d: Draft, s: Scheduled) => [s.rules?.[0] ?? true, d.weekdays, s.rules?.[2] ?? true, d.ask];

/** what the old switch did: Saturday and Sunday closed, the hours of the other days as they are */
export const weekdaysOnly = (d: Draft): Partial<Draft> => ({
  weekdays: true,
  week: d.week ? d.week.map((day, i) => (i < 5 ? day : [])) : null
});

const quarter = (m: number) => Math.min(1440, Math.max(0, Math.round(m / 15) * 15));
/** the window's stretches as they can be edited: to the quarter hour */
export const spansOf = (w: SendWindow): Span[][] =>
  w.week.map(runs => runs.map(([a, b]): Span => [quarter(a), quarter(b)]).filter(([a, b]) => a < b));

/** what a drag of a day's line does: a new stretch from one point to another, or one end of a stretch moved */
export type Drag = { kind: "new"; at: number } | { kind: "from" | "to"; span: Span };
export function dragged(spans: Span[], drag: Drag, to: number): Span[] {
  const m = quarter(to);
  if (drag.kind === "new") {
    const [a, b] = [quarter(drag.at), m].sort((x, y) => x - y);
    return a < b ? joined([...spans, [a, b]]) : spans;
  }
  const [a, b] = drag.span,
    next: Span = drag.kind === "from" ? [Math.min(m, b - 15), b] : [a, Math.max(m, a + 15)];
  return joined([...spans.filter(x => x[0] !== a || x[1] !== b), next]);
}

export const setDay = (week: Span[][], d: number, spans: Span[]) => week.map((x, i) => (i === d ? spans : x));
/** the day's stretches on Monday to Friday */
export const toWeekdays = (week: Span[][], d: number) => week.map((x, i) => (i < 5 ? week[d] : x));

const days = (n: number, spans: Span[]) => Array.from({ length: 7 }, (_, d) => (d < n ? spans : []));
export const PRESETS: { name: string; week: Span[][] }[] = [
  { name: "Weekdays 9 to 17", week: days(5, [[540, 1020]]) },
  {
    name: "Weekdays with a midday break",
    week: days(5, [
      [540, 720],
      [780, 1020]
    ])
  },
  { name: "Weekday mornings", week: days(5, [[480, 720]]) },
  { name: "Every day 9 to 17", week: days(7, [[540, 1020]]) },
  { name: "Any time", week: days(7, [[0, 1440]]) }
];

/** "8 to 12", "08:30 to 12:00" */
export const spanText = ([a, b]: Span) =>
  a % 60 || b % 60 ? `${clockText(a)} to ${clockText(b)}` : `${a / 60} to ${b / 60}`;

/** "today 16:20", "tomorrow 09:00", "Monday 09:00", "4 Jan 09:00", on the clock of the window */
export function momentText(at: Date | null, now: Date, zone: string) {
  if (!at) return "never";
  const c = clockOf(at, zone),
    day = dayIn(at, zone),
    away = (Date.parse(day) - Date.parse(dayIn(now, zone))) / 864e5,
    say = (o: Intl.DateTimeFormatOptions) => c.toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });
  const which =
    away === 0
      ? "today"
      : away === 1
        ? "tomorrow"
        : away < 7
          ? say({ weekday: "long" })
          : say({ day: "numeric", month: "short" });
  return `${which} ${clockText(c.getUTCHours() * 60 + c.getUTCMinutes())}`;
}

/** the next moment a message of a person whose step is due from `day` may leave */
export function nextFrom(day: string | null, now: Date, w: SendWindow) {
  const start = day && day > dayIn(now, w.zone) ? timeOf(new Date(`${day}T00:00:00Z`), w.zone) : now;
  return nextMoment(start, w);
}

const limit = (n: number | null) => (n === null ? "no limit" : String(n));
const since = (n: number | null) => (n === null ? "nobody" : `the last ${n} days`);

/** what a save changes, one line each; `waiting`: the people with a message still to get, and the first day one is due */
export function changes(
  s: Scheduled,
  before: Draft,
  after: Draft,
  team: TeamHours,
  { now, waiting, from }: { now: Date; waiting: { people: number; day: string | null }; from: string | null }
) {
  const a = windowFor(before, s, team),
    b = windowFor(after, s, team),
    out: string[] = [];
  const was = momentText(nextFrom(waiting.day, now, a), now, a.zone),
    will = momentText(nextFrom(waiting.day, now, b), now, b.zone);
  if (was !== will)
    out.push(
      waiting.people
        ? `${waiting.people} ${waiting.people === 1 ? "person" : "people"} waiting: next message moves from ${was} to ${will}`
        : `Next message moves from ${was} to ${will}`
    );
  if (JSON.stringify(a.week) !== JSON.stringify(b.week)) out.push(`Hours: ${weekText(a)}, now ${weekText(b)}`);
  if (a.zone !== b.zone) out.push(`Time zone: ${a.zone}, now ${b.zone}`);
  if (before.perDay !== after.perDay) out.push(`Messages a day: ${limit(before.perDay)}, now ${limit(after.perDay)}`);
  if (before.newPerDay !== after.newPerDay)
    out.push(`New people a day: ${limit(before.newPerDay)}, now ${limit(after.newPerDay)}`);
  if (before.skipDays !== after.skipDays)
    out.push(`Skips people contacted in: ${since(before.skipDays)}, now ${since(after.skipDays)}`);
  const added = after.daysOff.filter(d => !before.daysOff.includes(d)).length,
    gone = before.daysOff.filter(d => !after.daysOff.includes(d)).length;
  if (added) out.push(`${added} ${added === 1 ? "day" : "days"} off added`);
  if (gone) out.push(`${gone} ${gone === 1 ? "day" : "days"} off removed`);
  if (before.ask !== after.ask) out.push(after.ask ? "Each send waits for your word" : "Sends without asking");
  if (out.length && from) out.push(`It then sends from your account, not ${from}'s`);
  return out;
}
