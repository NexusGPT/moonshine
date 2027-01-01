/* The open requests of the CRM that a need with no job text can be filled from: the list, taking one over the need, and taking it back. */
import type { App, Need, Needs } from "../../../../src/screen-types.ts";
import { copyAsk, copyLine, heldIds } from "../crm-copy.ts";
import { textOf } from "../need-doc/text.ts";
import { sampleText } from "../newneed/copy.ts";
import type { CopyLine } from "../screen-need.ts";
import { isReal, markRead, snapshot } from "./facts.ts";

type State = { st: "idle" | "wait" | "ok" | "off"; list: CopyLine[] };
const fresh = (): State => ({ st: "idle", list: [] });
let S = fresh();
/** the need just filled from a request, and what it held before */
let used: { n: Need; before: Partial<Need>; had: string[] } | null = null;

const sampleId = (r: CopyLine) =>
  `sample-${String(r.t || "")
    .toLowerCase()
    .replace(/\W+/g, "-")}`;

export function resetRequests() {
  S = fresh();
  used = null;
}

/** the open requests that are no need yet, those that match the words typed */
export function rows(X: Needs, n: Need) {
  const held = new Set(X.needs.map(x => x.boId).filter(Boolean)),
    all: CopyLine[] = isReal()
      ? S.list.filter(r => !held.has(r.id ?? null))
      : X.crm.filter(b => !b.on && (b.id || sampleId(b)) !== n.boId);
  return all;
}

/** reads the open requests of the CRM copy once, without those that are a need already */
export async function load(X: Needs, done: () => void) {
  if (!isReal() || S.st === "wait" || S.st === "ok") return;
  const mine = S,
    held = heldIds(X);
  mine.st = "wait";
  const r = await copyAsk("POST", "/requests", { open: true, limit: 20, ...(held.length ? { exclude: held } : {}) });
  /* a copy that was never made has no request: crm-requests.ts says why */
  if (!r?.empty && (!r || r.available === false || !Array.isArray(r.requests))) mine.st = "off";
  else {
    mine.list = (r.requests ?? []).map(copyLine);
    mine.st = "ok";
  }
  if (mine === S) done();
}

/** the clients of the open requests, to say that a typed name is one of the CRM's */
export const clientNames = (X: Needs) => (isReal() ? S.list : X.crm).map(r => r.c);

const TAKEN = [
  "need",
  "client",
  "clientTeam",
  "boId",
  "place",
  "jobText",
  "started",
  "domain",
  "tone",
  "col",
  "bq",
  "edits",
  "contact"
] as const;

export async function takeRequest(K: App, X: Needs, n: Need, r: CopyLine, refresh: () => void) {
  used = { n, before: Object.fromEntries(TAKEN.map(k => [k, n[k]])), had: Object.keys(n) };
  /* the request fills what is empty and never what a person wrote */
  const known = X.needs.find(x => x !== n && x.client && x.client === r.c);
  if (!n.need || /^(untitled|new) need$/i.test(n.need)) n.need = r.t || "New need";
  Object.assign(n, { started: true, boId: r.id || sampleId(r) });
  delete n.bq;
  if (r.place && !n.place) n.place = r.place;
  if (r.team && !n.clientTeam) n.clientTeam = r.team;
  if (r.c && (!n.client || n.client === "No client")) {
    n.client = r.c;
    if (known)
      Object.assign(n, {
        domain: known.domain || "",
        tone: known.tone || "soft",
        col: known.col || n.col,
        clientTeam: n.clientTeam || known.clientTeam || ""
      });
  }
  if (!isReal()) {
    /* a request of the sample brings its own text */
    const text = sampleText(X.crm.indexOf(r));
    if (text && !textOf(n)) n.jobText = String(text);
  }
  X.save("needs");
  K.toast("Filled from the CRM request", () => undo(K, X));
  const id = isReal() && r.id ? String(r.id) : null;
  if (id) markRead(id, "wait");
  K.redraw();
  if (!id) return;
  const res = await copyAsk("GET", `/request?id=${encodeURIComponent(id)}`),
    q = res?.available !== false && res?.request;
  markRead(id, q ? "ok" : "fail");
  if (q && n.boId === r.id) {
    n.bq = snapshot(q);
    if (q.place && typeof q.place === "string") n.place = n.place || q.place;
    /* a text typed while the CRM's own was on its way stays */
    if (q.text && !textOf(n)) n.jobText = String(q.text);
    X.save("needs");
    refresh();
  }
  K.redraw();
}

export function undo(K: App, X: Needs) {
  if (!used) return;
  const { n, before, had } = used;
  used = null;
  Object.assign(n, before);
  for (const k of TAKEN) if (!had.includes(k)) Reflect.deleteProperty(n, k);
  X.save("needs");
  K.redraw();
}
