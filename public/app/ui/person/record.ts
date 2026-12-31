/* The CRM record of the person on the page, read from the app's copy of the CRM: the profile, the email, the phone and the
   history stay in the memory of the page. The history alone may come after it, from the CRM itself (historyIn "crm"). */

import type { App, Person } from "../../../../src/screen-types.ts";
import { APP } from "../../_kit/app.ts";
import { O01COPY } from "../copy.ts";
import { isPersonId } from "../copy-ids.ts";
import { recordKey } from "../crm-links.ts";
import { listCopy } from "../list-empty.ts";
import { data, isReal } from "../people/members.ts";
import { eventSaid } from "../people/said.ts";
import { changed } from "./live.ts";
import { plainText } from "./text.ts";
import type { CrmCopy, CrmEvent, FxPanelPerson } from "./types.ts";

export type Id = string | number | null | undefined;
export type CrmRecord = {
  st: "loading" | "done" | "off";
  why: string;
  copy: CrmCopy;
  history: CrmEvent[];
  past: "loading" | "done" | "off";
};
const records = new Map<string, CrmRecord>();
const recordOf = (id: Id) => (id ? (records.get(String(id)) ?? null) : null);
/** what their record of the copy is read by; someone of an imported file has a line there too */
const lineOf = (p: Pick<Person, "id" | "bo">) => recordKey(p) || p.bo?.id;
export const recordFor = (p: Person) => recordOf(lineOf(p));
export const copyOf = (id: Id) => recordOf(id)?.copy.person ?? null;
/** The address of their profile and where it comes from. Of a person of the CRM the CRM says it; whoever the app found, and is only
    linked to a record, keeps the address it found. */
export function addressOf(p: Pick<Person, "id" | "bo" | "linkedin" | "linkedinFrom"> | FxPanelPerson) {
  const line = p.id === undefined ? p.bo?.id : lineOf(p),
    copy = p.bo?.id || !p.linkedin ? copyOf(line) : null;
  return {
    address: copy?.linkedin || p.linkedin,
    from: copy?.linkedinFrom === undefined ? p.linkedinFrom : copy.linkedinFrom
  };
}
/** a page of a person is on screen: what came is drawn there */
const here = () => /^o01-(person|profile)$/.test(document.body.dataset.cur ?? "");
export const redraw = () => {
  if (here()) APP.redraw();
};

const KIND: { [kind: string]: string } = { proposal: "Proposal", entered: "Entered the CRM" };
/** one event as the page lists it: its kind, its day, and its text without HTML (a proposal says to whom and how it ended) */
const historyLine = (h: CrmEvent) => ({
  type: { label: KIND[h.kind ?? ""] ?? h.type?.label ?? "Action" },
  date: h.at || h.date || null,
  text:
    h.kind === "proposal"
      ? eventSaid({ ...h, text: undefined })
          .filter(Boolean)
          .join(": ")
      : plainText(h.text)
});
/** reads the record of a person of the CRM, once per visit */
export async function readRecord(K: App, p: Person) {
  const id = lineOf(p);
  /* the page of a need keeps the CRM's own number of a record it made (profile/actions.ts): no line of the copy has it for a key */
  if (!isReal(K) || !isPersonId(String(id)) || records.has(String(id))) return;
  const r: CrmRecord = { st: "loading", why: "", copy: {}, history: [], past: "loading" };
  records.set(String(id), r);
  const a = await O01COPY.person(String(id)).catch(() => null);
  if (a?.available !== false && a?.person) {
    r.st = "done";
    r.copy = a;
    r.history = (Array.isArray(a.history) ? a.history : []).map(historyLine);
    if (a.historyIn === "crm") void readHistory(r, String(id));
    else r.past = "done";
    /* whoever the app found, or a file brought, keeps what they came with: the CRM often holds a title and a company only */
    if (p.bo?.id === id) data(K).crm?.add?.(a.person);
  } else {
    r.st = "off";
    r.past = "off";
    r.why = a?.reason || "no answer";
  }
  changed();
  redraw();
}
async function readHistory(r: CrmRecord, id: string) {
  const a = await O01COPY.history(id);
  r.past = a.available === false ? "off" : "done";
  if (r.past === "off") r.why = a.reason || "The CRM did not answer";
  r.history = (Array.isArray(a.history) ? a.history : []).map(historyLine);
  changed();
  redraw();
}
export function readAgain(K: App, p: Person) {
  records.delete(String(lineOf(p)));
  void readRecord(K, p);
  redraw();
}

/** how the copy of the CRM stands, and "Copy now"; once it ended, the page reads its person again at the next draw */
export const LIST = listCopy("people", {
  live: () => O01COPY.mode === "real",
  here,
  redraw,
  ended() {
    O01COPY.forget();
    records.clear();
    redraw();
  },
  status: () => null
});
