/* Everything that was said with a person and that happened to them, on one line of time, each thing once. The messages of the need that is
   open, the messages and the CRM's lines of every need, the team's notes and the steps come from different places: here they are put
   together. No DOM, no store. */

export type Item = {
  /** its own for as long as what it tells stays */
  key: string;
  kind: "mail" | "note" | "call" | "event";
  icon: string;
  title: string;
  /** the words said or written */
  text: string;
  /** the time as it is shown */
  when: string;
  /** milliseconds, 0 when none is known */
  at: number;
  /** what came from the person */
  them?: boolean;
  /** written here and not sent */
  dry?: boolean;
  /** the need it was about, when it is another than the one that is open */
  need?: string;
};

export type Spoken = { them: boolean; by: string; text: string; when: string; dry?: boolean; step?: string };
export type Line = {
  kind: string;
  ic: string;
  from: string;
  by: string;
  text?: string | null;
  day: string;
  at: number;
};
export type Happened = { icon: string; what: string; sub: string; day: string; by?: "sent" | "reply"; need?: string };
export type Noted = { by: string; text: string; when: string; at?: string };

const MONTHS = "January February March April May June July August September October November December".split(" ");

/** the time a day written in words stands for, in the year of `now`; 0 when the words hold no day */
export function stamp(words: string, now = new Date()): number {
  /* "Today" and "Yesterday" are days too */
  const near = /(Today|Yesterday),? (\d{1,2}):(\d{2})/.exec(words);
  if (near)
    return new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - (near[1] === "Yesterday" ? 1 : 0),
      Number(near[2]),
      Number(near[3])
    ).getTime();
  const m = new RegExp(`(\\d{1,2}) (${MONTHS.join("|")})(?: (\\d{4}))?(?:, (\\d{1,2}):(\\d{2}))?`).exec(words);
  if (!m) return 0;
  return new Date(
    Number(m[3] || now.getFullYear()),
    MONTHS.indexOf(m[2]),
    Number(m[1]),
    Number(m[4] || 0),
    Number(m[5] || 0)
  ).getTime();
}

const same = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
const isCall = (s: string) => /call|phone/i.test(s);
const from = (by: string) => by.replace(/^(Sent|Logged|Written) by /, "").replace(/^From /, "");

export function timeline(x: {
  first: string;
  /** the need that is open, its messages are the `said` ones */
  need: string;
  said: Spoken[];
  lines: Line[];
  events: Happened[];
  notes: Noted[];
  /** the sample's lines of the open need tell the same messages as `said`, in other words */
  sample: boolean;
  now?: Date;
}): Item[] {
  const at = (words: string) => stamp(words, x.now),
    said: Omit<Item, "key">[] = x.said.map(m => ({
      kind: "mail",
      icon: m.them ? "reply" : "send",
      title: m.them ? `Reply from ${x.first}` : `${m.step || "Message"} from ${from(m.by) || "you"}`,
      text: m.text,
      when: m.when,
      at: at(m.when),
      them: m.them,
      dry: m.dry
    })),
    heard = new Set(x.said.map(m => same(m.text))),
    lines: Omit<Item, "key">[] = x.lines
      .filter(l => !(x.sample && l.from === x.need) && !(l.text && heard.has(same(l.text))))
      .map(l => {
        const call = isCall(l.kind),
          them = /^From /.test(l.by),
          need = l.from !== x.need && l.from !== "from the CRM" && l.from !== "No need" ? l.from : "";
        return {
          kind: call ? "call" : l.ic === "history" ? "event" : "mail",
          icon: call ? "phone" : l.ic === "history" ? "database" : them ? "reply" : "send",
          title:
            l.ic === "history"
              ? l.kind
              : call
                ? `${l.kind}${l.by ? `, ${l.by.toLowerCase()}` : ""}`
                : them
                  ? `Reply from ${x.first}`
                  : `${l.kind} from ${from(l.by) || "you"}`,
          text: l.text || "",
          when: l.day,
          at: l.at > 1e11 ? l.at : at(l.day),
          them,
          need
        };
      }),
    /* a CRM's own line is told once: with its words, from the lines */
    told = x.lines.some(l => l.ic === "history"),
    /* a step that a message brought goes with that message */
    carried = (e: Happened) =>
      !!e.by &&
      [...said, ...lines].some(
        m => m.kind === "mail" && !!m.them === (e.by === "reply") && (m.need || x.need) === e.need
      ),
    events: Omit<Item, "key">[] = x.events
      .filter(e => e.what !== "Note added" && !(told && e.icon === "database") && !carried(e))
      .map(e => ({
        kind: e.icon === "phone" || e.icon === "video" ? "call" : "event",
        icon: e.icon,
        title: e.what,
        text: "",
        when: e.day,
        at: at(e.day)
      })),
    notes: Omit<Item, "key">[] = x.notes.map(n => ({
      kind: "note",
      icon: "notebook-pen",
      title: `Note from ${n.by}`,
      text: n.text,
      when: n.when,
      at: n.at && !Number.isNaN(Date.parse(n.at)) ? Date.parse(n.at) : at(n.when)
    }));
  /* newest first; what has no time keeps its order, after the rest */
  const count = new Map<string, number>(),
    keyed = (x: Omit<Item, "key">): Item => {
      const k = `${x.kind}|${x.title}|${x.when}|${x.text}`,
        n = count.get(k) ?? 0;
      count.set(k, n + 1);
      return { ...x, key: `${k}|${n}` };
    };
  return [...said, ...lines, ...events, ...notes]
    .map((item, i) => ({ item, i }))
    .sort((a, b) => b.item.at - a.item.at || a.i - b.i)
    .map(a => keyed(a.item));
}

export const FILTERS = [
  ["all", "All"],
  ["mail", "Emails"],
  ["note", "Notes"],
  ["call", "Calls"]
] as const;
export type Filter = (typeof FILTERS)[number][0];

/** "All", and the kinds that hold something */
export const filtersOf = (items: Item[]) => FILTERS.filter(([id]) => id === "all" || items.some(x => x.kind === id));
export const shownBy = (items: Item[], f: Filter) => (f === "all" ? items : items.filter(x => x.kind === f));
