/* Which steps of one sequence the sequences job would not send, and why, as it is now and as the Rules tab would save it: asked of
   the job's own plan (sequences.ts plansFor), so the calendar of the tab never shows a message the job holds. A hold that ends by
   itself (a contact grows old, the team's wait passes) says from which day. It sends and writes nothing. */

import type { Held, Hold, HeldBody } from "../../../src/contracts/held.ts";
import { dayIn, runsOn, windowOf } from "../../../src/contracts/sending.ts";
import { timeOf } from "../../../src/zone-clock.ts";
import type { Queryable } from "../db/database.ts";
import { readDoc } from "./docs.ts";
import { inner, KEY, liveOf, plansFor, type SequenceMessaging } from "./sequences.ts";
import type { SequencesDoc } from "./stored-docs.ts";
import type { Hours } from "./when.ts";

/** the days the calendar shows */
const AHEAD = 36;

export async function heldOf({
  db,
  messaging,
  refused,
  now,
  hours,
  by,
  seq,
  schedule,
  ask
}: HeldBody & {
  db: Queryable;
  messaging: SequenceMessaging;
  refused: boolean;
  now: Date;
  hours: Hours;
  by: string | null;
}): Promise<Held> {
  const stored = inner((await readDoc(db, KEY))?.value),
    was = stored?.list?.find(s => s.id === seq);
  if (!stored || !was) return { holds: [] };
  const rules = [0, 1, 2, 3].map(k => (k === 3 ? ask : (was.rules?.[k] ?? [true, true, true, false][k]))),
    changed = JSON.stringify([was.schedule, was.rules?.[3] ?? false]) !== JSON.stringify([schedule, ask]),
    /* a save of a change makes its writer the owner (routes/v3/state.ts keepSequences) */
    s = { ...was, schedule, rules, ...(changed && by ? { owner: by } : {}) },
    D: SequencesDoc = { ...stored, list: stored.list.map(x => (x.id === seq ? s : x)) };
  const runs = D.runs?.[seq] ?? {},
    steps = (D.enrolled?.[seq] ?? []).map(String).flatMap(person => {
      const run = runs[person];
      if (run && "stopped" in run && run.stopped) return [];
      const done = run && "steps" in run ? (run.steps ?? {}) : {};
      return s.steps.flatMap((_, i) => (done[i] && !done[i].failed ? [] : [{ seq, person, i }]));
    });
  const live = await liveOf(messaging, refused),
    holdsAt = async (due: typeof steps, at: Date) =>
      (await plansFor(db, D, due, { now: at, live, messaging })).plans.filter(p => p.why);
  const holds = new Map<string, Hold>(
    (await holdsAt(steps, now)).map(p => [
      `${p.person}\n${p.i}`,
      { person: p.person, step: p.i, why: String(p.why), from: null, ...(p.skip ? { skip: true } : {}) }
    ])
  );
  /* a step that waits for the invitation to be accepted does not leave before it is (sequences.ts dueSteps) */
  for (const d of steps) {
    const run = runs[d.person],
      done = run && "steps" in run ? (run.steps ?? {}) : {},
      next = s.steps.findIndex((_, i) => !done[i] || done[i].failed),
      key = `${d.person}\n${d.i}`;
    if (d.i === next && s.steps[d.i].cond && !(run && "accepted" in run && run.accepted) && !holds.has(key))
      holds.set(key, { person: d.person, step: d.i, why: "waiting for the invitation to be accepted", from: null });
  }
  const window = windowOf(s, hours),
    today = dayIn(now, window.zone);
  let still = steps.filter(d => {
    const h = holds.get(`${d.person}\n${d.i}`);
    return !!h && !h.skip && !h.why.startsWith("waiting for the invitation");
  });
  for (let k = 1; k <= AHEAD && still.length; k++) {
    const day = new Date(Date.parse(today) + k * 864e5).toISOString().slice(0, 10),
      end = runsOn(day, window).at(-1)?.[1];
    if (!end) continue;
    /* the last minute of the day at which a message may still leave */
    const held = new Set(
      (await holdsAt(still, timeOf(new Date(Date.parse(day) + (end - 1) * 60000), window.zone))).map(
        p => `${p.person}\n${p.i}`
      )
    );
    for (const d of still) {
      const h = holds.get(`${d.person}\n${d.i}`);
      if (h && !held.has(`${d.person}\n${d.i}`)) h.from = day;
    }
    still = still.filter(d => held.has(`${d.person}\n${d.i}`));
  }
  return { holds: [...holds.values()] };
}
