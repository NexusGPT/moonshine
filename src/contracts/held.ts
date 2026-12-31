/* What the Rules tab asks and gets about the people the job would hold, and the one rule the server and a page that holds its own
   documents both ask: was this person contacted by another sequence in the last days. */

import { z } from "zod";
import { sendingScheduleSchema } from "./sending.ts";

export const heldBodySchema = z
  .object({ seq: z.string().min(1).max(200), schedule: sendingScheduleSchema.optional(), ask: z.boolean() })
  .strict();
export type HeldBody = z.infer<typeof heldBodySchema>;

/** a step of a person that the job would not send now, and why; `from`: the first day it no longer holds it, null when none in the
    coming weeks; skip: this step never goes, and the next one may */
export type Hold = { person: string; step: number; why: string; from: string | null; skip?: boolean };
export type Held = { holds: Hold[] };

type Sent = { on?: string; to?: string };
/** Whether another sequence reached this person, by their id or the same address, in the last `days` days. `counts` says which
    records are a contact, `place` makes two ways of writing one address one; `joined` a person of a campaign. */
export function contactedIn<R extends { steps?: { [step: string]: X } }, X extends Sent>(
  runs: { [seq: string]: { [person: string]: R } | undefined },
  p: { seq: string; person: string; to?: string },
  now: Date,
  days: number,
  {
    counts,
    place,
    joined
  }: { counts: (x: X) => boolean; place: (v: unknown) => string; joined?: (r: R, person: string) => boolean }
) {
  const same = (to: unknown) => !!place(to) && place(to) === place(p.to);
  return Object.entries(runs).some(
    ([seq, people]) =>
      seq !== p.seq &&
      Object.entries(people ?? {}).some(
        ([person, r]) =>
          Object.values(r?.steps ?? {}).some(
            x => counts(x) && (person === p.person || same(x.to)) && +now - Date.parse(x.on ?? "") < days * 864e5
          ) || joined?.(r, person) === true
      )
  );
}
