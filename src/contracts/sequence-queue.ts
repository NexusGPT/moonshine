// The queue of messages and the counts of each step: what the server answers and what its actions take
// (server/app/routes/v3/sequence-queue.ts, server/app/schedule/queue.ts).
import { z } from "zod";
import { isoDateSchema } from "./base.ts";
import { keySchema } from "./documents.ts";

export type QueueItem = {
  seq: string;
  sequence: string;
  person: string;
  name: string;
  /** the step's place in the sequence, from 0 */
  step: number;
  /** the screen's channel: out, inv, msg or inm */
  ch: string;
  /** the day it leaves, YYYY-MM-DD in `zone` */
  day: string;
  /** as it will leave; "" when a value is missing, and `why` says which */
  subject: string;
  text: string;
  /** why it waits or will not go; null: it goes */
  why: string | null;
  checked: { by: string | null; at: string } | null;
  moved: { day: string; by: string | null; on: string } | null;
};
export type Queue = {
  zone: string;
  today: string;
  days: number;
  /** false: a practice installation, nothing leaves */
  live: boolean;
  /** true: the messaging service runs the sequences itself, so no day can be changed from here */
  byService: boolean;
  /** the team's limits a day: inv, msg, inm, mail (e-mail) */
  limits: { [channel: string]: number };
  items: QueueItem[];
  /** how many next messages fall after the days asked for */
  later: number;
};

const who = { seq: keySchema, person: keySchema };
const step = z.number().int().min(0).max(100);
export const moveBodySchema = z.strictObject({ ...who, step, day: isoDateSchema.nullable() });
export const checkBodySchema = z.strictObject({ ...who, step, checked: z.boolean() });
export const stopBodySchema = z.strictObject(who);
export type ActionEnd = { ok: true; why?: undefined } | { ok: false; why: string };

export type StepFigures = {
  i: number;
  ch: string;
  /** messages that left for real */
  sent: number;
  /** practice runs: nothing left */
  practised: number;
  /** of an invitation step only */
  accepted: number;
  /** people whose reply came after this step */
  replied: number;
  /** of those, the ones the messaging service read as interested */
  interested: number;
  /** the app records no meeting */
  booked: null;
  failed: number;
  /** people whose next message is this step, today, whatever the period */
  waiting: number;
};
export type SequenceFigures = { id: string; name: string; steps: StepFigures[] };
export type Figures = { zone: string; from: string | null; to: string | null; sequences: SequenceFigures[] };
