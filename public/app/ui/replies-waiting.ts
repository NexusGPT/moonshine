/* What the other screens read of the Inbox: the replies that wait for an answer, by need, and the messages with a person. */
import type { App, Need, Person } from "../../../src/screen-types.ts";
import { dayYear, type Message, newest } from "./last-contact.ts";
import { addedAt } from "./need-people.ts";
import { O01INBOX } from "./screen-inbox.ts";
import { O01SEQ } from "./screen-sequences.ts";
import { raised } from "./step-days.ts";
import { APPWORDS } from "./words.ts";

/** How many conversations wait on each need, by the need's place in the list; a conversation with no need is not in it. */
export function repliesByNeed(K: App): { [need: number]: number } {
  const o: { [need: number]: number } = {};
  try {
    for (const l of O01INBOX?.threads(K) ?? [])
      if (l.wait && !l.closed && l.need != null) o[l.need] = (o[l.need] || 0) + 1;
  } catch {
    /* no inbox yet: nothing waits there */
  }
  return o;
}

type Said = Message & { channel: string; need: number | null; applied: boolean };
let kept: Map<number, Said[]> | null = null;

/** The messages with the person at a place in K.P, in every conversation of the Inbox; read once per draw. */
export function messagesWith(K: App, place: number): Said[] {
  if (!kept) {
    const o = new Map<number, Said[]>();
    kept = o;
    Promise.resolve().then(() => {
      kept = null;
    });
    for (const l of O01INBOX?.threads?.(K) || [])
      o.set(l.p, [
        ...(o.get(l.p) || []),
        ...l.messages.map((m, i) => ({ ...m, channel: l.channel, applied: l.applied && !i }))
      ]);
  }
  return kept.get(place) || [];
}

/** When a person last replied about a need: NaN when no time was stored, undefined when they never did. To apply is not to reply. */
function repliedAt(K: App, place: number, need: number): number | undefined {
  const at = messagesWith(K, place)
    .filter(m => m.them && !m.applied && m.need === need)
    .map(m => m.at);
  return at.length ? at.reduce((a, b) => (b > a || Number.isNaN(a) ? b : a)) : undefined;
}

/** The step a person stands at on a need: the stored one, set on this day, moved up by what its sequences wrote and what they answered. */
export function stepSince(K: App, p: Person, need: number, step: number, setOn: string | undefined) {
  const wrote = O01SEQ.wrote(p.id).filter(w => w.need === need),
    contacted = raised(step, 2, setOn, wrote[0]?.at),
    answered = raised(contacted, 3, setOn, wrote.find(w => w.answered)?.at);
  return raised(answered, 3, setOn, repliedAt(K, K.idx(p), need));
}

/** The day a person joined a need. */
export const joinedOn = (n: Need, p: Person) => dayYear(addedAt(n, p)) || "Not stated";
/** The last thing the app stored of a person in a need (they joined, were skipped, written to or answered), with its day. */
export const lastEvent = (K: App, n: Need, p: Person, skipped: string | number | null | undefined) =>
  newest([
    { said: "Added", at: addedAt(n, p) },
    { said: "Skipped", at: skipped },
    ...[
      ...O01SEQ.wrote(p.id).map(w => ({ ...w, them: false })),
      ...messagesWith(K, K.idx(p)).filter(m => !m.dry && !m.applied)
    ]
      .filter(m => m.need === n.i)
      .map(m => ({ said: m.them ? APPWORDS.KEY.replied : APPWORDS.KEY.contacted, at: m.at }))
  ]);

/** The day of the first message with a person about a need, "" when none has a day. */
export function firstTalk(K: App, p: Person, need: number) {
  const at = [...O01SEQ.wrote(p.id), ...messagesWith(K, K.idx(p)).filter(m => !m.applied)]
    .filter(m => m.need === need && Number.isFinite(m.at))
    .map(m => m.at);
  return at.length ? new Date(Math.min(...at)).toISOString() : "";
}
