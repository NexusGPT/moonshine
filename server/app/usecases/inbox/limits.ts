/* Port: the number of signed choice 7, read once per request (no statement today).
   A partner can change it: the record that stores the change does not exist yet (handoff question 1).
   Until it does, this port answers the signed defaults; the reads pass it into their one
   statement as a parameter, so swapping this port changes no read. */
import { DEFAULT_LIMITS } from "./constants.ts";

export type Limits = { silenceCount: number };

export function readLimits(): Limits {
  return { ...DEFAULT_LIMITS };
}
