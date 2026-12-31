/* Every message a colleague wrote to the person of a conversation in their other ones, which the reader does not see, the latest
   first; one a colleague, day and channel. */
import type { Who } from "../inbox-team.ts";
import { dayOf } from "./said.ts";
import { msOf } from "./times.ts";
import type { Thread } from "./types.ts";

export function contactsOf(threads: Thread[], t: Thread, isMe: (who: Who) => boolean, channel: (x: Thread) => string) {
  const found = new Map<string, { who: Who; day: string; via: string; at: number; thread: string }>();
  for (const x of threads.filter(x => x.p === t.p && x.id !== t.id))
    x.msgs.forEach((m, i) => {
      if (m.by == null || m.by === "them" || isMe(m.by)) return;
      const day = dayOf(x, i),
        via = m.via ?? channel(x),
        at = m.ms || msOf({ at: m.at, day }) || (/^(today|yesterday)$/i.test(day) ? Date.now() : 0);
      found.set(`${m.by} ${day} ${via}`, { who: m.by, day, via, at, thread: x.id });
    });
  return [...found.values()].sort((a, b) => b.at - a.at);
}
