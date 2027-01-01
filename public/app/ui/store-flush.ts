/* What AppStore.flush() answers: saved, or why the write did not land. store.ts keeps the write loop. */
import type { FlushResult, Store } from "../../../src/screen-types.ts";

/** how the store stands once a write was answered; `older`: the line of a tab that saves nothing more */
type Stand = { older: string | false; signedOut: boolean; brand?: string };
type Waiter = { tell(r: FlushResult): void; told: boolean; refused: string };

export const SIGNED_OUT = "You are signed out, so your last change is not saved. Sign in to save it.";

/** the answer that stays: a write the store tries again is waited for */
export const lasting = (r: FlushResult): Promise<FlushResult> =>
  !r.ok && r.reason === "offline" ? r.later : Promise.resolve(r);

/** writes now, and answers once nothing is tried again */
export const flushed = (store: Pick<Store, "flush">) => store.flush().then(lasting);

/** who waits for the writes to be answered; `dirty`: the documents still to be written */
export function flushWaiters(dirty: ReadonlySet<string>, stand: () => Stand) {
  let list: Waiter[] = [];
  /* the words of each document refused for good, the last one last; a write of it that lands takes it out */
  const refusals = new Map<string, string>();
  const answer = ({ older, signedOut }: Stand, refused: string): FlushResult | null => {
    if (older) return { ok: false, reason: "older", line: older };
    if (dirty.size) return signedOut ? { ok: false, reason: "signed-out", line: SIGNED_OUT } : null;
    return refused ? { ok: false, reason: "refused", line: refused } : { ok: true };
  };
  return {
    wait: () => new Promise<FlushResult>(tell => list.push({ tell, told: false, refused: "" })),
    /** a refusal belongs to who waited for that write, never to a later flush */
    refuse(key: string, line: string) {
      refusals.delete(key);
      refusals.set(key, line);
      for (const w of list) w.refused = line;
    },
    landed: (key: string) => void refusals.delete(key),
    refused: () => [...refusals.values()].at(-1) ?? "",
    /** every write was answered: who waits is told. After a failed write they hear it now, and once more when it lands */
    settle() {
      const now = stand(),
        was = list;
      list = [];
      for (const w of was) {
        const said = answer(now, w.refused);
        if (said) {
          w.tell(said);
          continue;
        }
        list.push(w);
        if (w.told) continue;
        const { tell } = w,
          later = new Promise<FlushResult>(f => {
            w.tell = f;
          });
        w.told = true;
        tell({ ok: false, reason: "offline", line: `Not saved yet. ${now.brand || "The app"} tries again.`, later });
      }
    }
  };
}
