/* The team's notes on a person: the saved document ui.person, field notes, under the person's key (personKey), each { t, at, by }; an entry
   under the plain person id and the older notes kept on the person (p.pf) are read too. by is a name, or { userId, email, name } of the
   person who wrote it. The full profile and the Person page read and write them here. */
import type { App, Member, Person } from "../../../src/screen-types.ts";
import { AppStore } from "./store.ts";

export type NoteBy = { userId?: string | null; email?: string | null; name?: string | null };
/** crit: the criterion of a need it is about; top: when it was moved to the top */
export type UpNote = {
  t?: string;
  text?: string;
  at?: string;
  by?: string | NoteBy | null;
  crit?: string;
  top?: string;
};
/** own: it is kept in ui.person, so it can be changed or removed; an older one and a sample one are only read */
export type PersonNote = { w: Member; t: string; at?: string; crit?: string; top?: string; own?: boolean };

const kept = () => {
  const d: { notes: { [key: string]: UpNote[] } } = AppStore.get(
    "ui.person",
    { add: {}, out: {}, sc: {}, notes: {}, ch: "all" },
    1
  );
  d.notes = d.notes && typeof d.notes === "object" ? d.notes : {};
  return d.notes;
};

/** A person's key in ui.person: in real mode the CRM id or "id:<p.id>", else the place in K.P. */
export function personKey(K: App, p: Person, real: boolean) {
  return !real ? K.idx(p) : p.bo?.id ? p.bo.id : p.id != null && p.id !== "" ? "id:" + p.id : "place:" + K.idx(p);
}

/** The letters of a name on its round mark. */
export function initials(s: string) {
  return (
    s
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(w => w[0].toUpperCase())
      .join("") || "?"
  );
}

/** Who wrote a note, as this reader sees it: "me" of `team` for their own, a note with no writer names nobody. */
export function authorOf(by: UpNote["by"], reader: NoteBy | null, team: Member[]): Member {
  const mine = team.find(o => o.me) || { n: "You", i: "YO", me: true };
  if (by == null) return reader ? { n: "A colleague", i: "?" } : mine;
  if (typeof by === "string") return team.find(o => o.n === by) || { n: by, i: initials(by) };
  const mail = (by.email || "").toLowerCase();
  if (
    reader &&
    (by.userId && reader.userId ? by.userId === reader.userId : mail && mail === (reader.email || "").toLowerCase())
  )
    return { ...mine, me: true };
  const b = team.find(o => (by.name ? o.n === by.name : mail && (o.email || "").toLowerCase() === mail)),
    name = b?.n || by.name || mail.split("@")[0] || "A colleague";
  return { ...(b || { i: initials(name) }), n: name, me: false };
}

/** Every note on a person, once each, the newest first. */
export function notesOf(K: App, p: Person, real: boolean, team: Member[]): PersonNote[] {
  const D = kept(),
    key = personKey(K, p, real),
    seen = new Set<string>(),
    /* written before the person joined the CRM, or by an older page */
    keys = new Set([key, ...(p.id != null ? [`id:${p.id}`, p.id] : [])].map(String)),
    older: (UpNote | string)[] = Object.values(p.pf || {}).flatMap(r => r?.notes || []),
    stored = new Set<UpNote | string>([...keys].flatMap(k => D[k] || []));
  return [...stored, ...older]
    .flatMap(x => {
      const n: UpNote = typeof x === "string" ? { t: x } : x || {},
        t = n.t || n.text,
        k = `${t}|${n.at || ""}`;
      if (!t || seen.has(k)) return [];
      seen.add(k);
      return [{ w: authorOf(n.by, AppStore.me(), team), t, at: n.at, crit: n.crit, top: n.top, own: stored.has(x) }];
    })
    .sort((a, b) => String(b.top || b.at || "").localeCompare(String(a.top || a.at || "")));
}

/** Keeps a note by the reader, now. */
export function addNote(K: App, p: Person, real: boolean, text: string, crit?: string) {
  const m = AppStore.me(),
    D = kept(),
    key = personKey(K, p, real);
  if (!Array.isArray(D[key])) D[key] = [];
  D[key].unshift({
    t: text.slice(0, 2000),
    at: new Date().toISOString(),
    by: m ? { userId: m.userId || null, email: m.email || null, name: m.name || null } : null,
    ...(crit ? { crit } : {})
  });
  AppStore.save("ui.person");
  void AppStore.flush();
}

/* a note of ui.person, found by what it says and when it was written, under any of the person's keys */
function find(K: App, p: Person, real: boolean, note: { t: string; at?: string }) {
  const D = kept(),
    keys = [personKey(K, p, real), ...(p.id != null ? [`id:${p.id}`, p.id] : [])].map(String);
  for (const key of keys) {
    const list = D[key],
      i = Array.isArray(list)
        ? list.findIndex(x => (x.t || x.text) === note.t && (x.at || "") === (note.at || ""))
        : -1;
    if (i >= 0) return { list, i };
  }
  return null;
}
const keep = () => {
  AppStore.save("ui.person");
  void AppStore.flush();
};

export function editNote(K: App, p: Person, real: boolean, note: PersonNote, text: string) {
  const at = find(K, p, real, note);
  if (!at || !text.trim()) return;
  at.list[at.i] = { ...at.list[at.i], t: text.trim().slice(0, 2000), text: undefined };
  keep();
}
export function topNote(K: App, p: Person, real: boolean, note: PersonNote) {
  const at = find(K, p, real, note);
  if (!at) return;
  at.list[at.i] = { ...at.list[at.i], top: new Date().toISOString() };
  keep();
}
/** takes a note away and gives back the way to put it where it was */
export function removeNote(K: App, p: Person, real: boolean, note: PersonNote): (() => void) | null {
  const at = find(K, p, real, note);
  if (!at) return null;
  const [gone] = at.list.splice(at.i, 1);
  keep();
  return () => {
    at.list.splice(Math.min(at.i, at.list.length), 0, gone);
    keep();
  };
}
