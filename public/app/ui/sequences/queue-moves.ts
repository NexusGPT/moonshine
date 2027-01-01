/* "Send a day later" and "Stop" on several messages of the queue: one server action each, in turn, until one is refused. What is said
   counts what was done, and "Undo" puts each moved message back where it stood. */
import type { QueueItem } from "../../../../src/contracts/sequence-queue.ts";
import { later } from "./queue-words.ts";

/** one action of the queue (queue-data.ts queueAct): why it was refused, else "" */
type Act = (
  action: "move" | "stop",
  body: { seq: string; person: string; step?: number; day?: string | null }
) => Promise<string>;
export type Outcome = { said: string; undo?: () => Promise<string> };

async function inTurn(rows: QueueItem[], one: (x: QueueItem) => Promise<string>) {
  let n = 0;
  for (const x of rows) {
    const why = await one(x);
    if (why) return { n, why };
    n += 1;
  }
  return { n, why: "" };
}
const move = (act: Act, x: QueueItem, day: string | null) =>
  act("move", { seq: x.seq, person: x.person, step: x.step, day });

export async function sendLater(rows: QueueItem[], act: Act): Promise<Outcome> {
  const { n, why } = await inTurn(rows, x => move(act, x, later(x.day)));
  if (!n) return { said: why };
  const moved = rows.slice(0, n),
    whom = rows.length === 1 ? `${rows[0].name} waits a day` : `${n} messages wait a day`;
  return {
    said: why ? `${n} of ${rows.length} wait a day. ${why}` : whom,
    /* a message somebody had moved before goes back to that day, not to the day the sequence would give it */
    undo: async () => (await inTurn(moved, x => move(act, x, x.moved ? x.day : null))).why
  };
}

export async function stopFor(rows: QueueItem[], act: Act): Promise<Outcome> {
  const { n, why } = await inTurn(rows, x => act("stop", { seq: x.seq, person: x.person })),
    whom = rows.length === 1 ? `Stopped for ${rows[0].name}` : `Stopped for ${n} people`;
  return { said: why ? (n ? `Stopped for ${n} of ${rows.length} people. ${why}` : why) : whom };
}
