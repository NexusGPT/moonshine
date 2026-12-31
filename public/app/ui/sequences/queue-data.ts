/* The queue as the server answers it (GET sequences/queue): read once when a page needs it, and again after an action. What is on
   screen stays while the next answer is read. */
import { useEffect, useSyncExternalStore } from "react";
import type { Queue, QueueItem } from "../../../../src/contracts/sequence-queue.ts";
import { AppStore } from "../store.ts";
import type { App } from "../../../../src/screen-types.ts";
import { actHere, queueHere } from "./queue-here.ts";
import { awayFromReal } from "./real.ts";

/** the days ahead the queue shows */
const DAYS = 14;
type State = { queue: Queue | null; failed: string; reading: boolean };
let state: State = { queue: null, failed: "", reading: false };
const watch = new Set<() => void>();
/** the screen of the page, for the queue worked out here */
let screen: App | null = null;
const here = () => (screen ? queueHere(screen, DAYS) : null);
const put = (to: Partial<State>) => {
  state = { ...state, ...to };
  for (const f of watch) f();
};
const said = async (r: Response) => {
  const body: { error?: { message?: string } } = await r.json().catch(() => ({}));
  return body.error?.message ?? `The server answered ${r.status}`;
};

export async function readQueue() {
  /* a trial or demo page counts its own documents: the server reads the real ones only */
  if (awayFromReal(AppStore)) return put({ queue: here(), failed: "", reading: false });
  put({ reading: true });
  try {
    await AppStore.flush();
    const r = await fetch(`/api/v3/sequences/queue?days=${DAYS}`, { credentials: "same-origin" });
    if (!r.ok) return put({ failed: await said(r), reading: false });
    const queue: Queue = await r.json();
    put({ queue, failed: "", reading: false });
  } catch {
    put({ failed: "The server was not reached", reading: false });
  }
}

/** one action on the queue; answers why it was refused, else "" */
export async function queueAct(
  action: "move" | "check" | "stop",
  body: Parameters<typeof actHere>[1]
): Promise<string> {
  try {
    if (awayFromReal(AppStore)) {
      actHere(action, body);
      return "";
    }
    const r = await fetch(`/api/v3/sequences/queue/${action}`, {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body)
    });
    return r.ok ? "" : await said(r);
  } catch {
    return "The server was not reached";
  }
}

/** the queue on screen: `now` shows an action before the server has answered it */
export const patchItems = (change: (items: QueueItem[]) => QueueItem[]) => {
  if (state.queue) put({ queue: { ...state.queue, items: change(state.queue.items) } });
};
export const keyOf = (x: QueueItem) => `${x.seq}~${x.person}`;
export const todayCount = (q: Queue | null) => q?.items.filter(x => x.day === q.today).length ?? 0;

export function useQueue(K: App) {
  screen = K;
  const now = useSyncExternalStore(
    f => {
      watch.add(f);
      return () => watch.delete(f);
    },
    () => state
  );
  useEffect(() => {
    void readQueue();
  }, []);
  return now;
}
