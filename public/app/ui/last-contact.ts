/* What Moonshine wrote to a person and what they answered, read from the sequences' runs and the Inbox's conversations; never
   guessed from the person's status in a need. */
import { answered, left, type Run } from "./sequence-figures.ts";

/** One message of a conversation; at: its time, NaN when none was stored. */
export type Message = { them: boolean; by: string; text: string; at: number; dry: boolean };
type Contact = { what: string; at: number; them: boolean };

/** A message of a sequence that went for real, by the need the sequence is for (its place); `answered`: the last one before an answer
    that stopped the sequence for the person. */
export type Wrote = { need: number; at: number; answered: boolean };
/** What the sequences wrote to a person for a need, the first message first. */
export function wroteTo(
  list: { id: string; need: number | null }[],
  runs: Record<string, Record<string, Run>>,
  personId: string
): Wrote[] {
  return list
    .flatMap(({ id, need }) => {
      const r = runs[id]?.[personId],
        at = Object.values(r?.steps ?? {})
          .filter(left)
          .map(x => Date.parse(x.on ?? ""))
          .filter(Number.isFinite)
          .sort((a, b) => a - b),
        last = answered(r) ? at.length - 1 : -1;
      return need == null ? [] : at.map((t, i) => ({ need, at: t, answered: i === last }));
    })
    .sort((a, b) => a.at - b.at);
}
/** The need a conversation was about at a time: the one a sequence last wrote for by then. */
export const needAt = (wrote: Wrote[], at: number): number | null => wrote.findLast(w => w.at <= at)?.need ?? null;

const KIND: Record<string, string> = { inv: "Invitation", msg: "Message", inm: "Paid message", out: "Email" };

/** The messages of one conversation of the Inbox: its lines, then what was written here in a dry run. */
export function messagesIn(
  lines: { by?: number | string; t?: string; ms?: number }[],
  replies: { t?: string; on?: string; by?: number | string }[],
  nameOf: (by: number | string) => string
): Message[] {
  return [
    ...lines.flatMap(({ by = 0, t, ms = NaN }) =>
      t ? [{ them: by === "them", by: by === "them" ? "" : nameOf(by), text: t, at: ms, dry: false }] : []
    ),
    ...replies.flatMap(r =>
      r.t ? [{ them: false, by: nameOf(r.by ?? 0), text: r.t, at: Date.parse(r.on || ""), dry: true }] : []
    )
  ];
}

/* every contact with a person, the latest first; one with no stored time comes last */
function contactsOf(runs: Run[], messages: Message[]): Contact[] {
  const ours = (kind: string, dry: boolean) => (dry ? `${kind} not sent: dry run` : `${kind} sent`),
    out: Contact[] = [
      ...runs.flatMap(r =>
        Object.values(r.steps || {})
          .filter(x => x.on && !x.failed && !x.already && !x.skipped)
          .map(x => ({
            what: ours(KIND[x.ch || ""] || "Message", x.dry !== false),
            at: Date.parse(x.on || ""),
            them: false
          }))
      ),
      ...messages.map(m => ({ what: m.them ? "They replied" : ours("Message", m.dry), at: m.at, them: m.them }))
    ];
  return out.sort((a, b) => (b.at || 0) - (a.at || 0));
}

/** The last contact with a person; null when there is none. A run that a reply stopped says so even when no message is kept. */
export function lastContact(...[runs, messages]: Parameters<typeof contactsOf>) {
  if (!messages.some(m => m.them) && runs.some(r => r.stopped === "replied"))
    return { what: "They replied", at: NaN, them: true };
  return contactsOf(runs, messages)[0] || null;
}

/** A stored time as "8 December, 11:05"; a day written in words stays as it was written, no time gives "". */
export function dayTime(at: string | number | null | undefined): string {
  if (!at || (typeof at === "string" && !/^\d{4}-\d\d-\d\d/.test(at))) return String(at || "");
  const d = new Date(at);
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}, ${d.toTimeString().slice(0, 5)}`;
}

/** The day of a stored time, with its year: "28 December 2026"; "" when none was stored. */
export function dayYear(at: string | number | null | undefined): string {
  const d = new Date(at || NaN);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}
/** The newest of what happened to a person, with its day; a dash when nothing has one. */
export function newest(events: { said: string; at?: string | number | null }[]): string {
  const [last] = events
    .filter(e => dayYear(e.at))
    .sort((a, b) => new Date(b.at ?? 0).getTime() - new Date(a.at ?? 0).getTime());
  return last ? `${last.said} ${dayYear(last.at)}` : "—";
}

/** Who sent a message, in words: the reader is "You" in a list of names. */
export function sentBy(name: string) {
  return `Sent by ${name === "You" ? "you" : name}`;
}

/** The Conversations of a person: what the Inbox holds with them and their history in the CRM, the latest first. */
export function historyOf(
  messages: (Message & { channel: string; need: string })[],
  crm: { type?: { label?: string }; text?: string | null; date?: string | null }[]
) {
  return [
    ...messages.map(m => ({
      kind: m.channel,
      ic: m.them ? "reply" : "send",
      from: m.need || "No need",
      srcIc: "briefcase",
      by: m.them ? `From ${m.by}` : m.dry ? "Not sent: dry run" : sentBy(m.by),
      text: m.text,
      at: m.at || 0,
      day: dayTime(m.at)
    })),
    ...crm.map(x => ({
      kind: x.type?.label || "Action",
      ic: "history",
      from: "from the CRM",
      srcIc: "database",
      by: "",
      text: x.text,
      at: Date.parse(x.date || "") || 0,
      day: dayYear(x.date)
    }))
  ].sort((a, b) => b.at - a.at);
}
