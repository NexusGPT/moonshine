/* When a sequence may send: its own schedule, or the team's sending hours when it has none. Pure, with no database and no clock of
   its own: the sequences job, the queue's days, the confirmation and the page all ask here, so none says another thing than the job
   does. A day is a day of the window's time zone. */

import { z } from "zod";
import { clockOf, timeOf } from "../zone-clock.ts";

const knownZone = (v: string) => {
  try {
    return !!new Intl.DateTimeFormat("en-GB", { timeZone: v });
  } catch {
    return false;
  }
};
const quarter = z.number().int().min(0).max(1440).multipleOf(15);
/** one stretch of a day in which messages leave: [from, to), in minutes of the day, to the quarter hour */
const spanSchema = z.tuple([quarter, quarter]).refine(([a, b]) => a < b, "a stretch ends after it starts");
export type Span = z.infer<typeof spanSchema>;
const count = (most: number) => z.number().int().min(1).max(most).nullable().optional();

/** What a sequence keeps of its own; every part is optional and an absent one is as before the schedule existed. */
export const sendingScheduleSchema = z
  .object({
    /** Monday first: the stretches of each day in which a message may leave. Absent: the team's hours. */
    week: z.array(z.array(spanSchema).max(12)).length(7).optional(),
    timeZone: z.string().max(64).refine(knownZone, "not a time zone").optional(),
    /** messages a day, and people who get their first step a day, at most; null or absent: no limit of its own */
    perDay: count(1000),
    newPerDay: count(1000),
    /** nobody contacted by another sequence in this many days; null: nobody is skipped; absent: the rule of 90 days */
    skipDays: count(730),
    daysOff: z
      .array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
      .max(366)
      .optional()
  })
  .strict();
export type SendingSchedule = z.infer<typeof sendingScheduleSchema>;

/** the settings' sending_hours */
export type TeamHours = { start: string; end: string; time_zone: string };
export type Scheduled = { rules?: boolean[]; schedule?: unknown };

export type SendWindow = {
  zone: string;
  /** the sequence set its own week; else these are the team's hours */
  own: boolean;
  /** Monday first: [from, to) in minutes of the day */
  week: [number, number][][];
  off: string[];
};

const DAY_MS = 864e5;
/* more than a year of days off in a row cannot be saved, so a day with sending is found within this many */
const LOOK = 400;

export function scheduleOf(s: Scheduled): SendingSchedule | null {
  if (s.schedule === undefined || s.schedule === null) return null;
  const read = sendingScheduleSchema.safeParse(s.schedule);
  /* a schedule nobody can read sends nothing: an empty week */
  return read.success ? read.data : { week: [[], [], [], [], [], [], []] };
}

const minutes = (hm: string) => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
/** stretches in order, those that touch or overlap as one */
export function joined(spans: readonly Span[]): Span[] {
  const out: Span[] = [];
  for (const [from, to] of [...spans].sort((a, b) => a[0] - b[0])) {
    const last = out.at(-1);
    if (last && from <= last[1]) last[1] = Math.max(last[1], to);
    else out.push([from, to]);
  }
  return out;
}

export function windowOf(s: Scheduled, team: TeamHours): SendWindow {
  const own = scheduleOf(s),
    zone = own?.timeZone ?? team.time_zone,
    off = own?.daysOff ?? [];
  if (own?.week) return { zone, own: true, week: own.week.map(joined), off };
  const days = (s.rules?.[1] ?? true) ? 5 : 7;
  /* the team's end is the last minute that still sends */
  return {
    zone,
    own: false,
    off,
    week: Array.from({ length: 7 }, (_, d) =>
      d < days ? [[minutes(team.start), minutes(team.end) + 1] as const].map(([a, b]): [number, number] => [a, b]) : []
    )
  };
}

export const dayIn = (t: Date, zone: string) => clockOf(t, zone).toISOString().slice(0, 10);
const weekdayOf = (day: string) => (new Date(day).getUTCDay() + 6) % 7;
const after = (day: string, n: number) => new Date(Date.parse(day) + n * DAY_MS).toISOString().slice(0, 10);
const minuteOf = (t: Date, zone: string) => {
  const c = clockOf(t, zone);
  return c.getUTCHours() * 60 + c.getUTCMinutes();
};

/** the runs of a day; none on a day off */
export const runsOn = (day: string, w: SendWindow) => (w.off.includes(day) ? [] : (w.week[weekdayOf(day)] ?? []));
export const neverSends = (w: SendWindow) => w.week.every(d => !d.length);

/** whether a message may leave at this moment */
export function mayLeave(t: Date, w: SendWindow) {
  const m = minuteOf(t, w.zone);
  return runsOn(dayIn(t, w.zone), w).some(([a, b]) => m >= a && m < b);
}

/** the first moment from `t` on at which a message may leave; null when none ever does */
export function nextMoment(t: Date, w: SendWindow): Date | null {
  if (mayLeave(t, w)) return t;
  if (neverSends(w)) return null;
  const from = dayIn(t, w.zone);
  for (let k = 0; k < LOOK; k++) {
    const day = after(from, k);
    for (const [a] of runsOn(day, w)) {
      const at = timeOf(new Date(Date.parse(day) + a * 60000), w.zone);
      /* an hour the clock skips in spring is not inside its run */
      if (at > t && mayLeave(at, w)) return at;
    }
  }
  return null;
}

/** the first day from `day` on with any sending; `day` itself when none ever has */
export function firstDay(day: string, w: SendWindow) {
  for (let k = 0; k < LOOK; k++) if (runsOn(after(day, k), w).length) return after(day, k);
  return day;
}

/** whether nothing more leaves on the day of `t`: its last run is over */
export const dayOver = (t: Date, w: SendWindow) =>
  minuteOf(t, w.zone) >= (runsOn(dayIn(t, w.zone), w).at(-1)?.[1] ?? 0);

export const clockText = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** the window of one day as the team's hours are written, for the reader of a step's day (server/app/schedule/when.ts stepDue) */
export function hoursOn(day: string, w: SendWindow): TeamHours {
  const runs = runsOn(day, w);
  return {
    time_zone: w.zone,
    start: clockText(runs[0]?.[0] ?? 0),
    end: clockText(Math.min(runs.at(-1)?.[1] ?? 1440, 1440) - 1)
  };
}

export const hoursAWeek = (w: SendWindow) =>
  w.week.flat().reduce((sum, [a, b]) => sum + Math.round((b - a) / 15) / 4, 0);

/** how many days another sequence's contact keeps a person out of this one; null: it does not */
export function skipDaysOf(s: Scheduled): number | null {
  const own = scheduleOf(s)?.skipDays;
  return own !== undefined ? own : (s.rules?.[2] ?? true) ? 90 : null;
}

const NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** the days and hours when every day that sends has the same single run, which is what one start and one end can say; else null */
export function evenHours(w: SendWindow): { days: number[]; start: string; end: string } | null {
  const days = w.week.flatMap((runs, d) => (runs.length ? [d] : [])),
    first = w.week[days[0] ?? 0]?.[0];
  if (!first || days.some(d => w.week[d].length !== 1 || w.week[d][0][0] !== first[0] || w.week[d][0][1] !== first[1]))
    return null;
  /* the team's run ends one minute after its end; a sequence's own ends where it says */
  return { days, start: clockText(first[0]), end: clockText(Math.min(w.own ? first[1] : first[1] - 1, 1439)) };
}

/** "6 h", "4 h 15" */
export const hoursText = (hours: number) =>
  Number.isInteger(hours) ? `${hours} h` : `${Math.floor(hours)} h ${String((hours % 1) * 60).padStart(2, "0")}`;

/** "Mon to Fri, 08:00 to 19:00", or the hours a week when the days differ */
export function weekText(w: SendWindow) {
  if (neverSends(w)) return "No sending hours";
  const even = evenHours(w);
  const all = hoursAWeek(w);
  if (!even) return Number.isInteger(all) ? `${all} hours a week` : `${hoursText(all)} a week`;
  const { days, start, end } = even,
    row = days.every((d, i) => d === days[0] + i);
  const which =
    days.length === 7
      ? "Every day"
      : row && days.length > 1
        ? `${NAMES[days[0]]} to ${NAMES[days.at(-1) ?? 0]}`
        : days.map(d => NAMES[d]).join(", ");
  return `${which}, ${start} to ${end}`;
}
