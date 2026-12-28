/* The signed-in member's conversations in the app's database, held while the page is open: asked once as it opens, then again
   (main.ts), so a reply that came shows without a reload. */
import { readThreads } from "./server.ts";
import type { ServerThread } from "./types.ts";

/** The conversations of a later read. One opened before keeps its messages; when the last one is new it stands after them, and they are asked
    again as it is looked at. */
const joined = (had: ServerThread[], read: ServerThread[]) => {
  const old = new Map(had.map(x => [x.threadId, x]));
  return read.map((x): ServerThread => {
    const o = old.get(x.threadId),
      last = x.lastMessage;
    if (!o) return x;
    if (o.lastMessage?.at === last?.at) return { ...x, messages: o.messages, sent: o.sent, readAt: o.readAt };
    return { ...x, messages: o.messages && last ? [...o.messages, last] : undefined };
  });
};

/** `changed` is called when there is something else to show */
export function serverThreads(changed: () => void) {
  const SRV: { items: ServerThread[]; state: "" | "wait" | "ok" | "fail" } = { items: [], state: "" };
  const received = () => {
    if (SRV.state || typeof fetch !== "function") return SRV.items;
    SRV.state = "wait";
    readThreads()
      .then(items => {
        SRV.items = items;
        SRV.state = "ok";
      })
      .catch(e => {
        SRV.state = "fail";
        console.info(`[app inbox] the conversations of the app: ${e instanceof Error ? e.message : e}`);
      })
      .then(changed);
    return SRV.items;
  };
  /** one that fails leaves the list as it is: the next asks again */
  const readOn = async () => {
    if (SRV.state !== "ok") return;
    const read = await readThreads().catch(() => null),
      items = read && joined(SRV.items, read);
    if (!items || JSON.stringify(items) === JSON.stringify(SRV.items)) return;
    SRV.items = items;
    changed();
  };
  return { SRV, received, readOn };
}
