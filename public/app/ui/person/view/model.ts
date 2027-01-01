/* One person as the panel and the full page show them: everything is read from what the app holds (their needs, the readings of the criteria,
   the copy of the CRM, the messages, the team's notes). A part with no source stays empty: nothing here is made up. */
import type { App, Criterion, Need, Person, ScoreRead } from "../../../../../src/screen-types.ts";
import { webLink } from "../../dom.ts";
import { data, isReal, lastOf, msShut, ownerOf, sourceOfRow, sources, stepWord } from "../../people/members.ts";
import { freeOn, initials } from "../../people/said.ts";
import type { Place } from "../../people/types.ts";
import { O01INBOX } from "../../screen-inbox.ts";
import { addressOf, copyOf, readRecord } from "../record.ts";
import { fromCopy, fromPerson, type Shown } from "../shown.ts";
import { activityOf, allNotes, placesOf, talkWith } from "../talk.ts";
import { decode } from "../text.ts";
import { APPSERVICE } from "../../words.ts";

export type NeedRow = {
  n: number;
  need: Need;
  name: string;
  client: string;
  step: string;
  score: number | null;
  closed: string;
};
export type Reading = { c: Criterion; r: ScoreRead };

const unread = new Set<number>();
/** asks once for what only the server holds of this person; the answer draws the page again */
export function ask(K: App, p: Person) {
  void readRecord(K, p);
  const i = K.idx(p);
  if (unread.has(i)) return;
  unread.add(i);
  O01INBOX.read(K, i);
}

export function needsOf(K: App, p: Person): NeedRow[] {
  const X = data(K),
    shut = new Set(msShut(K, p).map(m => m.n));
  return placesOf(K, p).map((m: Place) => {
    const need = X.needs[m.n];
    return {
      n: m.n,
      need,
      name: need.need,
      client: need.client,
      step: stepWord(K, p, m),
      score: m.sc,
      closed: shut.has(m.n) ? (X.needClosed(need)?.text ?? "Closed") : ""
    };
  });
}

/** the criteria of one need with what was read of this person for each; none while the need's criteria are not confirmed, or where the
    people search scores, which says nothing of each */
export function criteriaOf(K: App, p: Person, row: NeedRow | undefined): Reading[] {
  const X = data(K);
  if (APPSERVICE.searchScores || !row || X.open?.i !== row.n || !X.critOK(row.need)) return [];
  const { model } = X;
  return [...model.musts, ...model.scored].map(c => ({ c, r: model.read(p, c) }));
}
export const isMet = (r: ScoreRead) => !r.pending && r.status === "met";
export const toCheck = (r: ScoreRead) => r.pending || r.status === "not_stated";

export function viewOf(K: App, p: Person, at: number | null) {
  const needs = needsOf(K, p),
    cur = needs.find(n => n.n === at) ?? needs[0],
    id = p.bo?.id ? String(p.bo.id) : "",
    record = isReal(K) && id ? copyOf(id) : null,
    shown: Shown = record ? fromCopy(record, p) : fromPerson(p),
    owner = ownerOf(K, p),
    [job] = p.positions ?? [],
    places = placesOf(K, p),
    c = p.contact ?? {},
    once = (xs: (string | null | undefined)[]) => [...new Set(xs.flatMap(x => (x ? [decode(x)] : [])))];
  return {
    id: String(p.id),
    address: addressOf(p),
    name: decode(p.name),
    letters: p.initials || initials(p.name),
    title: decode(record?.title || job?.title || p.headline),
    company: decode(job?.company),
    place: decode(record?.city || p.location),
    years: p.years_total || 0,
    photo: record?.photo || p.photo,
    needs,
    cur,
    criteria: criteriaOf(K, p, cur),
    emails: once([...(record?.emails ?? []), record?.email, c.workEmail, ...(c.personalEmails ?? [])]),
    phones: once([...(record?.phones ?? []), record?.phone, c.mobilePhone, ...(c.phones ?? [])]),
    linkedin: webLink(decode(record?.linkedin || p.linkedin)) ? decode(record?.linkedin || p.linkedin) : "",
    owner: owner ? owner.n : "",
    source: sources()[sourceOfRow(K, { id: K.idx(p), p })].label,
    available: freeOn(p.bo?.availability),
    shown,
    talk: talkWith(K, p, places),
    events: activityOf(K, p, places),
    notes: allNotes(K, p),
    last: lastOf(K, p, Math.max(0, ...places.map(m => m.s)))
  };
}
export type View = ReturnType<typeof viewOf>;
