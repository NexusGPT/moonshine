/* What a conversation is to the search: the values its filters take, and every word it can be found by. */
import type { Need, Person } from "../../../../src/screen-types.ts";
import type { Who } from "../inbox-team.ts";
import type { Values } from "./filters.ts";
import { asleep } from "./times.ts";
import type { Entry, Thread } from "./types.ts";

type Rules = {
  entry(t: Thread): Entry;
  needOf(t: Thread): Need | null;
  holder(t: Thread): Who | null;
  isMe(who: Who | null | undefined): boolean;
  nameOf(who: Who | null): string;
  meaning(t: Thread): string;
  isLate(t: Thread): boolean;
  channel(t: Thread): string;
  sequence(t: Thread): string | undefined;
};

export const valuesOf =
  (r: Rules): Values =>
  (f, t) => {
    const who = r.holder(t),
      c = r.entry(t);
    if (f === "need") return [r.needOf(t)?.need ?? "No need yet"];
    if (f === "mean") return [r.meaning(t) || "Not read yet"];
    if (f === "own") return [who == null ? "Nobody" : r.isMe(who) ? "You" : r.nameOf(who)];
    if (f === "chan") return [r.channel(t)];
    if (f === "seq") return [r.sequence(t) ?? "Not in a sequence"];
    return [
      c.unread ? "New" : "",
      r.isLate(t) ? "Late" : "",
      t.msgs.some(m => m.file) ? "With a file" : "",
      asleep(c, t.since) ? "Snoozed" : "",
      c.archived ? "Archived" : ""
    ].filter(Boolean);
  };

export const saysOf = (p: Person, n: Need | null, more: string[]) =>
  [p.name, p.current, n?.need, n?.client, ...more].join(" ");
