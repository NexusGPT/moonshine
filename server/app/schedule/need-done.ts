/* When a need is done writing to a person: they were skipped or taken out of it, or they talk already. The marks are the need page's own
   (public/app/ui/screen-need.ts), by the need's id, else its place. A reply is the sequence's own rule. */
import type { JobNeed, JobPerson, Why } from "./stored-docs.ts";

/** the step of a need where people are met: the fifth of the six names of the settings (public/app/ui/words.ts) */
const INTERVIEWED = 4;
export function doneWith(p: JobPerson, need: JobNeed | null | undefined, needs: JobNeed[]): Why | null {
  if (!need) return null;
  const key = String(need.id ?? needs.indexOf(need));
  if (p.o01skip?.[key]) return "skipped in the need";
  if (need.gone?.some(who => who === `id:${p.id}` || who === `bo:${p.bo?.id}`)) return "taken out of the need";
  return Number(p.o01st?.[key]) >= INTERVIEWED ? "already at the interview or further in the need" : null;
}
