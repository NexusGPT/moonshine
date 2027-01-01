/* What the page says of a conversation: who must answer and since when, who a message was written to, and on which channel. */
import { noAnswer } from "../on-site.ts";
import type { App } from "../../../../src/screen-types.ts";
import type { Who } from "../inbox-team.ts";
import type { Channel, Entry, Thread } from "./types.ts";
import { refusedNow } from "../do-not-write.ts";
import { APPSERVICE } from "../words.ts";
import { dayTime } from "../last-contact.ts";
import { asleep, whenIn } from "./times.ts";

type Rules = {
  CH: { [channel: string]: Channel };
  entry(t: Thread): Entry;
  holder(t: Thread): Who | null;
  isMe(who: Who | null | undefined): boolean;
  nameOf(K: App, who: Who | null | undefined): string;
  firstOf(K: App, who: Who | null | undefined): string;
  waits(t: Thread): boolean;
};

/** the languages a reply is written in */
export const LANGS = [
  ["en", "English"],
  ["fr", "French"],
  ["nl", "Dutch"]
];
/** a conversation by e-mail: with the reader's address, or with the one left on the website */
export const byMail = (ch: string) => ch === "ol" || ch === "web";
/** the day a message was written on: a message names its day only when it is the first of it */
export const dayOf = (t: Thread, i: number) =>
  t.msgs
    .slice(0, i + 1)
    .reverse()
    .find(m => m.day)?.day || "";

const MEANS = new Map([
  ["interested", "Interested"],
  ["later", "Open later"],
  ["constraint", "Has a condition"],
  ["referral", "Suggests someone else"],
  ["elsewhere", "Already in a process elsewhere"],
  ["wrong-person", "Wrong person"],
  ["declined", "Not interested"],
  ["opt-out", "Asked not to be contacted"],
  ["automatic", "Automatic reply"]
]);
/** what their last reply means, in words; "" when the messaging service did not say */
export const meansOf = (t: Pick<Thread, "meaning">) => MEANS.get(t.meaning ?? "") ?? "";

export const sayings = ({ CH, entry, holder, isMe, nameOf, firstOf, waits }: Rules) => ({
  held: (K: App, t: Thread) => {
    const who = holder(t);
    if (who == null) return t.left ? `Held by ${t.left}, who left` : "Nobody took it yet";
    return isMe(who) ? "Held by you" : `Held by ${nameOf(K, who)}`;
  },
  /** who must answer and since when, and which colleague wrote before */
  stateLine: (K: App, t: Thread) => {
    const c = entry(t),
      ms = t.msgs,
      theirs = ms.findLastIndex(m => m.by === "them"),
      ours = ms.findLastIndex(m => m.by != null && m.by !== "them"),
      since = theirs < 0 ? "" : ` since ${ms[theirs].at} ${whenIn(dayOf(t, theirs))}`.trimEnd(),
      out: string[] = [],
      reply = c.replies?.at(-1);
    const refused = refusedNow(K.P[t.p]);
    if (refused) out.push("Asked not to be written to again.");
    if (c.archived) out.push("Archived.");
    else if (c.status === "done") out.push("Marked done.");
    else if (c.status === "declined") out.push("Not now. Nothing was sent.");
    else if (asleep(c, t.since)) out.push(`Snoozed until ${dayTime(c.snooze)}, or a new message.`);
    else if (waits(t))
      out.push(
        holder(t) == null
          ? `Waiting${since}; ${t.left ? "nobody holds it now" : "nobody took it yet"}.`
          : `Waiting on ${isMe(holder(t)) ? "you" : firstOf(K, holder(t))}${since}.`
      );
    else if (ms[ours]?.note) out.push(`The last message here: ${ms[ours].note}`);
    else if (theirs > ours) out.push(...(refused ? [] : [`They wrote last, ${whenIn(dayOf(t, theirs))}.`]));
    else if (ours >= 0)
      out.push(
        `Answered ${whenIn(dayOf(t, ours))} by ${isMe(ms[ours].by) ? "you" : firstOf(K, ms[ours].by)}.`.replace(
          "  ",
          " "
        )
      );
    if (reply) out.push(`${isMe(reply.by ?? 0) ? "Your" : "The"} last reply is a dry run: nothing was sent.`);
    const others = new Map<Who, string>();
    ms.forEach((m, i) => {
      if (m.by != null && m.by !== "them" && !isMe(m.by) && m.by !== holder(t)) others.set(m.by, dayOf(t, i));
    });
    const wrote = [...others].map(([by, day], i) => `${firstOf(K, by)}${i ? "" : " last wrote"} ${whenIn(day)}`);
    if (wrote.length) out.push(`${wrote.join(", ")}.`);
    if (t.kind && theirs >= 0 && ours < 0 && theirs === ms.findIndex(m => m.by === "them"))
      out.push(
        { web: "First message, through the website form.", job: `Applied to a ${APPSERVICE.networkName} job post.` }[
          t.ch
        ] || "This person wrote first."
      );
    return out.join(" ") || "New thread. Nothing was sent yet.";
  },
  /** who a message is written to: the person for ours; for theirs, the colleague who wrote just before, else the owner, else the firm */
  toOf: (K: App, t: Thread, i: number) => {
    if (t.msgs[i].by !== "them") return K.first(K.P[t.p]);
    const before = t.msgs.slice(0, i).findLast(m => m.by != null && m.by !== "them");
    if (before) return isMe(before.by) ? "you" : firstOf(K, before.by);
    return isMe(holder(t)) ? "you" : "the firm";
  },
  /** the channel of a message when it is not the conversation's own */
  viaOf: (t: Thread, i: number) => {
    const m = t.msgs[i],
      name = m.by === "them" ? t.msgs.slice(0, i).findLast(x => x.via)?.via : m.via,
      via = Object.values(CH).find(c => c.name === name);
    return via && via !== CH[t.ch] ? via : null;
  }
});

/** under an application the AI did not read */
export const NOT_FIT = noAnswer("The AI step was not reached: the reading below is the app's own.");
