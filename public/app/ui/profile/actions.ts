/* What is done to a person of a need on their page: a record in the CRM. What is kept
   for this page alone (its activity, a draft, what was written in a dry run) lives on the person, under the place of the need. */
import type { App, Person, PersonNeedRecord } from "../../../../src/screen-types.ts";
import { recordKey } from "../crm-links.ts";
import { AppCrmWrite } from "../crm-write.ts";
import { data, isReal } from "../people/members.ts";
import { decode } from "../person/text.ts";
import { O01NEEDPAGE as P } from "../screen-need.ts";

const none = (): PersonNeedRecord => ({
  st: null,
  out: false,
  seq: null,
  bo: false,
  draft: null,
  notes: [],
  sent: [],
  act: []
});
const placeOfNeed = (K: App) => String(data(K).ui.open ?? 0);
export const kept = (K: App, p: Person) => p.pf?.[placeOfNeed(K)] ?? none();
/** changes what is kept, and saves it */
export function keep(K: App, p: Person, change: (r: PersonNeedRecord) => void) {
  p.pf ??= {};
  const at = placeOfNeed(K);
  p.pf[at] ??= none();
  change(p.pf[at]);
  data(K).save("data");
}
export const now = () => new Date().toISOString();
export const log = (K: App, p: Person, icon: string, what: string, how: string) =>
  keep(K, p, r => {
    r.act.unshift([icon, "", what, how, now()]);
  });

export const closed = (K: App) => !!data(K).needClosed(data(K).open);
/** the sequence they are in, by name; "" for none */
export const sequenceOf = (p: Person) => P.seqOf(p);

/* ---- the CRM ---- */

const WRITE = "/api/v3/crm/write";
const OFF = "Writing to the CRM is not on yet";
/** whether the CRM connector takes a new record: asked once, and again when it did not answer. named: it says which fields, so this page shows no record of
    its own guess; the window shows the fields that will be written (../crm-write.ts) */
const writer: { on: boolean; named: boolean; why: string; asked: boolean } = {
  on: false,
  named: false,
  why: OFF,
  asked: false
};
/* the block stands on the person's own page and in the side panel of the People and need pages */
const drawn = () =>
  /^o01-(person|profile)$/.test(document.body.dataset.cur ?? "") || !!document.querySelector("[data-pf-crm]");
async function askWriter(K: App) {
  writer.asked = true;
  try {
    const r = await fetch(WRITE, { headers: { accept: "application/json" } }),
      a: { enabled?: boolean; reason?: string; fields?: string[] | null } = await r.json();
    writer.on = r.ok && a.enabled === true;
    writer.named = !!a.fields;
    writer.why = a.reason || OFF;
  } catch {
    /* no answer is not a "no": it is asked again at the next drawing, a few seconds on */
    writer.why = "The CRM did not answer. It is asked again";
    setTimeout(() => {
      writer.asked = false;
      if (drawn()) K.redraw();
    }, 5000);
  }
  if (drawn()) K.redraw();
}
export function crmWriter(K: App) {
  if (isReal(K) && !writer.asked) void askWriter(K);
  return isReal(K) ? writer : { on: true, named: false, why: "" };
}
export const inCrm = (K: App, p: Person) =>
  isReal(K) ? !!recordKey(p) : kept(K, p).bo || P.addedToCrm(p) || P.inCrm(p) || P.stepOf(p) >= 5;
/** what a new record of the CRM holds */
export function crmFields(p: Person) {
  const [job] = p.positions ?? [];
  return {
    name: decode(p.name).trim(),
    title: decode(job?.title || p.headline).trim(),
    company: decode(job?.company).trim(),
    place: decode(p.location).trim()
  };
}
/** the window that shows what will be written: nothing reaches the CRM before "Write" there */
export function addToCrm(K: App, p: Person) {
  if (isReal(K) && !writer.on) return;
  AppCrmWrite.open(p, { need: data(K).open?.need });
}
