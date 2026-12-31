/* The coming days of one sequence at its pace: who gets which step on which day, by the rules the sequences job holds a step to
   (server/app/schedule/sequences.ts): the window and its days off, the earliest due first, the sequence's and the team's limits a
   day, and each step its wait after the one before. A step that waits for an accepted invitation is counted as if the invitation
   is accepted by then. Pure. */

import type { Hold } from "./held.ts";
import { dayIn, dayOver, neverSends, runsOn, type SendWindow } from "./sending.ts";

/** a person with a message still to get: the step, and the first day it is due */
export type Due = { id: string; step: number; due: string };
export type ForecastDay = { first: Due[]; follow: Due[] };
export type Forecast = {
  days: { [day: string]: ForecastDay };
  /** the day the last person still waiting for a first message gets it; null with nobody to start */
  allStarted: string | null;
  last: string | null;
};

const after = (day: string, n: number) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10);
const HORIZON = 365;

export function forecast(input: {
  steps: readonly { ch: string; d: number }[];
  waiting: readonly Due[];
  window: SendWindow;
  now: Date;
  perDay: number | null;
  newPerDay: number | null;
  /** what this sequence sent today already */
  today: { sent: number; started: number };
  /** the team's limits a day by channel, and what the whole team used of them today */
  team: { limits: { [key: string]: number }; used: { [key: string]: number } };
  /** the steps the job would not send now (server/app/schedule/held.ts) */
  holds?: readonly Hold[];
}): Forecast {
  const { steps, window: w, now, perDay, newPerDay } = input,
    out: Forecast = { days: {}, allStarted: null, last: null };
  if (neverSends(w)) return out;
  const from = dayIn(now, w.zone);
  const holds = new Map((input.holds ?? []).map(h => [`${h.person}\n${h.step}`, h]));
  let pool = input.waiting.filter(p => p.step < steps.length).map(p => ({ ...p }));
  for (let k = 0; k < HORIZON && pool.length; k++) {
    const day = after(from, k);
    if (!runsOn(day, w).length || (k === 0 && dayOver(now, w))) continue;
    let sent = k ? 0 : input.today.sent,
      started = k ? 0 : input.today.started;
    const used = k ? {} : { ...input.team.used },
      lines: ForecastDay = { first: [], follow: [] };
    /* the job's order: first messages, then the follow-ups due longest */
    for (const p of [...pool].sort((a, b) => Number(!!a.step) - Number(!!b.step) || a.due.localeCompare(b.due))) {
      while (p.step < steps.length && p.due <= day) {
        const ch = steps[p.step].ch,
          key = ch === "out" ? "mail" : ch,
          limit = input.team.limits[key],
          held = holds.get(`${p.id}\n${p.step}`);
        if (held?.skip) {
          p.step++;
          p.due = after(day, Number(steps[p.step]?.d) || 0);
          continue;
        }
        if (held && (held.from === null || day < held.from)) break;
        if (perDay !== null && sent >= perDay) break;
        if (p.step === 0 && newPerDay !== null && started >= newPerDay) break;
        if (limit !== undefined && (used[key] ?? 0) >= limit) break;
        (p.step ? lines.follow : lines.first).push({ ...p });
        sent++;
        if (p.step === 0) started++;
        used[key] = (used[key] ?? 0) + 1;
        p.step++;
        p.due = after(day, Number(steps[p.step]?.d) || 0);
      }
    }
    if (lines.first.length || lines.follow.length) {
      out.days[day] = lines;
      out.last = day;
      if (lines.first.length) out.allStarted = day;
    }
    pool = pool.filter(p => p.step < steps.length);
  }
  if (pool.some(p => p.step === 0)) out.allStarted = null;
  return out;
}
