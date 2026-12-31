/* What a person does on the People page: add someone by hand, put people in a need, a sequence or the CRM, remove and restore them. */

import type { App, CrmLine, Need, Person } from "../../../../src/screen-types.ts";
import { APP } from "../../_kit/app.ts";
import { isFromFile } from "../copy-ids.ts";
import { AppCrmWrite } from "../crm-write.ts";
import { handleAt } from "../do-not-write.ts";
import { webLink } from "../dom.ts";
import { changed } from "../import/undo.ts";
import { putAt } from "../need-join.ts";
import { O01REASON } from "../reason.ts";
import { O01SEQ } from "../screen-sequences.ts";
import { noDetails, shared, TYPED } from "../shared.ts";
import { AppStore } from "../store.ts";
import { APPBRAND, plural } from "../words.ts";
import { byRecord, CP, forgetLinks } from "./copy.ts";
import { plainName } from "./doubles.ts";
import {
  again,
  data,
  idx,
  inCrm,
  isReal,
  members,
  mine,
  mode,
  ms,
  newForm,
  openNeeds,
  openPlace,
  page,
  placeOf,
  Q,
  recordOf,
  table
} from "./members.ts";
import { open, openSheet } from "./state.ts";
import type { NewPerson } from "./types.ts";

const people = (n: number) => plural(n, "person", "people");
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

/* ---- the people added here ---- */

/** the stored copy is read first: a person another page added meanwhile is kept (one per id) */
async function saveAdded() {
  if (AppStore.off) return;
  const my = mine(),
    j: { docs?: { [key: string]: { v?: number; d?: { added?: Person[] } } } } | null = await fetch("/api/v3/state")
      .then(r => r.json())
      .catch(() => null),
    stored = j?.docs?.["ui.people"];
  for (const p of (stored?.v === 1 && stored.d?.added) || [])
    if (p?.id && !my.added?.some(x => x.id === p.id)) my.added = [...(my.added ?? []), p];
  Q.saved = "";
  AppStore.save("ui.people");
}
function added(p: Person) {
  const my = mine();
  my.added = [...(my.added ?? []).filter(x => x.id !== p.id), clone(p)];
  Q.M = null;
  forgetLinks();
  saveAdded();
}
/** when the page loads, before anything reads the people: those added here join them, once each */
export function joinAdded() {
  const all = shared.DATA?.people;
  if (!Array.isArray(all)) return;
  for (const p of mine().added ?? []) if (p?.id && !all.some(x => x.id === p.id)) all.push(clone(p));
}
/** the person a record of the CRM stands for; one the app does not hold yet joins it, as a need or a sequence asks */
export function personOf(K: App, id: string, full?: CrmLine | null): Person | null {
  const had = byRecord(K).get(id),
    line = full ?? CP.byId.get(id);
  if (had || !line) return had ?? null;
  const p = data(K).crm.add(line);
  if (p) added(p);
  return p;
}
/** the people of the ticked lines, once each */
export function ticked(K: App): Person[] {
  const found = [...table().state.tick].map(id =>
    String(id).includes(":") ? personOf(K, String(id)) : K.P[placeOf(id)]
  );
  return [...new Set(found)].filter(p => !!p);
}
/** the ticked whom the app holds already: what the bar draws from. A tick alone brings nobody in; a press on an action does */
export function tickedHeld(K: App): Person[] {
  const found = [...table().state.tick].map(id =>
    String(id).includes(":") ? byRecord(K).get(String(id)) : K.P[placeOf(id)]
  );
  return [...new Set(found)].filter(p => !!p);
}

/** the sample fills the form with a person it makes up: its sources are not connected */
export const SAMPLES: { [source: string]: Pick<NewPerson, "name" | "title" | "company" | "city"> } = {
  linkedin: {
    name: "Lina Verbrugge",
    title: "Contract manager",
    company: "Brabant Rail Works",
    city: "Leuven, Belgium"
  },
  search: { name: "Tomas Delvaux", title: "Claims engineer", company: "Meuse Grid Services", city: "Namur, Belgium" },
  cv: {
    name: "Ines Marchal",
    title: "Contract administrator",
    company: "Scheldt Civil Works",
    city: "Antwerp, Belgium"
  }
};
export function openNew(from: string) {
  newForm(from === "cv" ? { ...SAMPLES.cv, src: "cv" } : {});
  Q.sheet = "new";
  again();
}
/** who of People has this address: one address is one person */
function hasLink(K: App, link: string) {
  const at = (address: string | null | undefined) => handleAt(address) ?? address;
  return link ? K.P.findIndex(p => at(p.linkedin) === at(link)) : -1;
}
/** who of People has the typed name. Two people can share one: it is said, and refuses nobody */
export const namesake = (K: App, name: string) =>
  name.trim() ? K.P.find((p, i) => plainName(p.name) === plainName(name) && !Q.removed.has(i)) : undefined;
export function addPerson(K: App) {
  const f = Q.np,
    name = f.name.trim(),
    title = f.title.trim(),
    company = f.company.trim(),
    at = [title, company].filter(Boolean).join(" at ");
  if (!name) return K.toast("Type a name first");
  const link = webLink(f.link);
  if (f.link.trim() && !link) return K.toast("The link is not a web address");
  const email = f.email.trim(),
    need = f.need;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return K.toast("The email is not an address");
  const there = hasLink(K, link);
  if (there > -1) {
    const { name: known, bo } = K.P[there];
    newForm();
    if (Q.removed.has(there)) {
      openSheet("removed");
      return K.toast(`${known} was removed from People. Restore them here`);
    }
    Object.assign(Q, { sheet: null, open: null });
    open(mode.copy && bo?.id ? bo.id : there);
    return K.toast(`${known} is in People already`);
  }
  const p: Person = {
    ...noDetails(),
    id: `${TYPED}${Date.now().toString(36)}`,
    name,
    short: name,
    initials: name
      .split(/\s+/)
      .map(w => w[0])
      .slice(0, 2)
      .join("")
      .toUpperCase(),
    headline: at,
    current: at,
    location: f.city.trim(),
    linkedin: link,
    positions: title || company ? [{ title, company }] : [],
    source: f.src ? `sample ${f.src}` : "manual",
    kept: false,
    stage: "",
    rank: K.P.length + 1
  };
  if (email) p.contact = { workEmail: email };
  K.D.people.push(p);
  p.score = data(K).model.score(p);
  added(p);
  newForm();
  Q.sheet = null;
  Q.open = idx(K, p);
  K.toast(`${name} added to People`);
  table().ask(true);
  again();
  /* into the need chosen in the window, at its first step; the reason is asked where the need asks one */
  if (need != null) {
    Q.add = { ids: [idx(K, p)], to: need, st: 0 };
    void addToNeed(K);
  }
}

/* ---- into a need ---- */

export function openAdd(K: App, ps: Person[]) {
  const needs = openNeeds(K),
    free = needs.find(n => ps.some(p => !ms(K, p).some(m => m.n === n.i))) ?? needs[0];
  Q.add = { ids: ps.map(p => idx(K, p)), to: free?.i ?? -1, st: 1 };
  Q.sheet = "add";
  again();
}
export const inIt = (K: App, n: Need, ps: Person[]) => ps.filter(p => ms(K, p).some(m => m.n === n.i)).length;
/** a person joins with a reason: who has none on this need is asked "Why selected?" first, and Cancel adds nobody */
export async function addToNeed(K: App) {
  const { ids, to, st } = Q.add,
    X = data(K),
    n = X.needs[to],
    ps = ids.map(i => K.P[i]).filter(Boolean),
    fresh = n
      ? ps.filter(
          p =>
            !members(K)
              .get(idx(K, p))
              ?.some(m => m.n === n.i)
        )
      : [];
  Q.sheet = null;
  again();
  if (!n || !fresh.length) return;
  const ask = O01REASON.noYes(n, fresh);
  if (ask.length) {
    const said = await O01REASON.ask(K, n, ask, "yes", { sub: `${people(ask.length)}, into the need ${n.need}` });
    if (!said) return again();
    for (const r of said) O01REASON.save(n, r.person, "yes", r.reason);
  }
  putAt(K, X, n, fresh, st);
  Q.M = null;
  /* asked from the page of a person, the table may not be made yet */
  if (page.T) page.T.state.tick = new Set();
  K.toast(`${people(fresh.length)} added to ${n.need}. Not scored yet for this need`);
  again();
}

/* ---- into a sequence, into the CRM ---- */

export async function addToSequence(K: App, ps: Person[], { id, name }: { id: string; name: string }) {
  const X = data(K),
    can = ps.filter(p => X.canContact(p));
  if (can.length < ps.length) K.toast(`${people(ps.length - can.length)} marked Do not contact left out`);
  if (!can.length) return again();
  /* the reasons are asked first for those who have none */
  const at = O01SEQ.all().find(s => s.id === id)?.need;
  if (await O01REASON.askSequence(K, X, can, name, at == null ? null : X.needs[at])) {
    const said = O01SEQ.join(
      id,
      can.map(p => p.id)
    );
    for (const p of can) Q.seq.add(idx(K, p));
    table().state.tick = new Set();
    K.toast(said);
  }
  again();
}
/** the write panel shows what it would write for one person at a time; the next one opens when it is closed. Closed with nothing
    written, it stops the series and says how many were added */
function writeEach(K: App, ps: Person[], done = 0) {
  const p = ps[done];
  if (!p) return;
  AppCrmWrite.open(p);
  const wait = setInterval(() => {
    if (AppCrmWrite.isOpen()) return;
    clearInterval(wait);
    if (inCrm(K, p)) writeEach(K, ps, done + 1);
    else if (ps.length > 1) K.toast(`Stopped: ${done} of ${ps.length} added to the CRM`);
  }, 300);
}
/** the ones the CRM does not hold yet; how many it holds is said */
function newToCrm(K: App, ps: Person[]) {
  const fresh = ps.filter(p => !inCrm(K, p)),
    there = ps.length - fresh.length;
  if (there) K.toast(`${people(there)} already in the CRM left out`);
  return fresh;
}
export const writeToCrm = (K: App, ps: Person[]) => writeEach(K, newToCrm(K, ps));
export function addToCrm(K: App, ps: Person[]) {
  const fresh = newToCrm(K, ps);
  table().state.tick = new Set();
  if (mode.copy || isReal(K)) writeEach(K, fresh);
  else {
    for (const p of fresh) Q.crm.add(idx(K, p));
    K.toast(
      fresh.length === 1
        ? `Sample: ${K.first(fresh[0])} would be added to the CRM as record ${recordOf(K, fresh[0])}`
        : `Sample: ${plural(fresh.length, "record")} would be created in the CRM`
    );
  }
  again();
}

/* ---- out of the list, and back ---- */

/** with the copy, a person of the CRM stays: no record of the CRM is removed from here */
export function askRemove(K: App, ps: Person[]) {
  const ours = mode.copy ? ps.filter(p => !inCrm(K, p)) : ps,
    there = ps.length - ours.length;
  if (there) K.toast(`${people(there)} of the CRM stay: ${APPBRAND.name} removes no record of the CRM`);
  if (ours.length) {
    Q.rm = ours.map(p => idx(K, p));
    Q.sheet = "rm";
  }
  again();
}
/** the people of a file live in the copy, so the server takes them out of the lists, or puts them back; false when it did not */
async function sendOfFile(ids: string[], back: boolean) {
  const done = await fetch("/api/v3/import/remove", {
    method: "POST",
    credentials: "same-origin",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ids, back })
  })
    .then(r => r.ok)
    .catch(() => false);
  if (done) changed();
  return done;
}
/** the keys in the copy of the ticked people who came from a file */
export const ofFile = (K: App) => Q.rm.map(i => String(K.P[i]?.bo?.id ?? "")).filter(isFromFile);
export async function restoreOfFile({ id, name }: CrmLine) {
  if (!(await sendOfFile([String(id)], true))) return APP.toast("Not restored. Try again.");
  APP.toast(`${name} restored`);
  openSheet("removed");
}
export async function remove(K: App) {
  const by = K.H?.member || "you",
    open = openPlace(),
    imported = ofFile(K);
  if (imported.length && !(await sendOfFile(imported, false))) return K.toast("Nobody was removed. Try again.");
  for (const i of Q.rm)
    if (!isFromFile(K.P[i]?.bo?.id)) Q.removed.set(i, { why: "Removed by you", by, at: new Date().toISOString() });
  if (open != null && Q.rm.includes(open)) Q.open = null;
  K.toast(`${people(Q.rm.length)} removed. Restore from Removed`);
  Q.rm = [];
  Q.sheet = null;
  table().state.tick = new Set();
  table().ask(true);
  again();
}
/** one person back, or all of them */
export function restore(i?: number) {
  const n = Q.removed.size;
  if (i == null) Q.removed = new Map();
  else Q.removed.delete(i);
  APP.toast(i == null ? `${people(n)} restored` : `${APP.P[i].short} restored, back in every need`);
  table().ask(true);
  again();
}
