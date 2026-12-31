/* The list of needs without its drawing: what a need can be made of, and the open requests of the CRM under the list.
   needs/needs.tsx draws it; the page of one need (screen-need.ts) owns what a need is and what can be done to it. */
import type { App, Need, Needs } from "../../../src/screen-types.ts";
import { copyAsk, copyLine, heldIds } from "./crm-copy.ts";
import { requestsWait } from "./crm-requests.ts";
import { fold } from "./fold.ts";
import { dayFull } from "./need-dates.ts";
import { newOwner } from "./need-owner.ts";
import { weeksIn } from "./needs/angles.ts";
import { type CopyBody, type CopyLine, O01NEEDLIST, O01NEEDMADE, O01NEEDTPL } from "./screen-need.ts";
import { shared } from "./shared.ts";
import { AppStore } from "./store.ts";

/** the words the requests of the CRM are read by, kept from one visit to the next */
export type NeedsUi = { q: string };

const FRESH: NeedsUi = { q: "" },
  here = { ...FRESH };
export const ui = (): NeedsUi => (!AppStore || AppStore.off ? here : AppStore.get("ui.needs", { ...FRESH }, 2));
const asked = () => ui().q.trim();

const holds = (q: string, words: (string | undefined)[]) => fold(words.join(" ")).includes(fold(q));
/** the needs that hold what is searched, as the search box finds them */
export const found = (ns: Need[]) => ns.filter(n => holds(asked(), [n.need, n.client, n.clientTeam, n.team]));

/** the people added to a need in each of the last eight weeks */
export function weeksOf(n: Need): number[] {
  return weeksIn(n, O01NEEDLIST.real());
}

/* ---- the open requests of the CRM that are no need yet ---- */
type Copy = {
  /** "idle" nothing asked, "wait" the first answer is on its way, "ok", "off" no answer */
  st: "idle" | "wait" | "ok" | "off";
  list: CopyLine[];
  total: number;
  /** the search and the needs of the last question */
  q: string;
  held: string;
  busy: boolean;
};
const PAGE = 20;
const copy: Copy = { st: "idle", list: [], total: 0, q: "", held: "", busy: false };
let turn = 0,
  sampleShown = PAGE,
  typing: ReturnType<typeof setTimeout> | undefined;

/** Reads the requests of the copy: the first ones of the search, or with `more` the next ones. */
export async function readCopy(K: App, X: Needs, more = false) {
  const q = asked(),
    exclude = heldIds(X),
    mine = ++turn,
    body: CopyBody = { open: true, limit: PAGE, offset: more ? copy.list.length : 0 };
  if (q) body.q = q;
  if (exclude.length) body.exclude = exclude;
  copy.held = exclude.join(",");
  copy.busy = true;
  if (!more && !copy.list.length) copy.st = "wait";
  if (more || copy.st === "wait") again(K);
  const r = await copyAsk("POST", "/requests", body);
  if (mine !== turn) return; /* a later question was asked: this answer is dropped */
  copy.busy = false;
  /* a copy that was never made has no request: crm-requests.ts says why */
  if (r?.empty || (r && r.available !== false && Array.isArray(r.requests))) {
    const rows = (r.requests ?? []).map(copyLine);
    copy.list = more ? copy.list.concat(rows) : rows;
    copy.total = Number(r.total) || copy.list.length;
    copy.q = q;
    copy.st = "ok";
  } else {
    copy.st = more ? "ok" : "off";
    if (r?.reason) console.info(`[app needs] copy: ${r.reason}`);
  }
  again(K);
}
const again = (K: App) => {
  if (document.querySelector("#view .o01nl")) K.redraw();
};

/** why there is no request to list, when the CRM or its copy is the reason */
export const noRequests = (K: App, X: Needs) =>
  O01NEEDLIST.real() && !asked() && copy.st !== "wait" && !requests(X).rows.length
    ? requestsWait(
        "#view .o01nl",
        () => readCopy(K, X),
        () => K.redraw()
      )
    : null;

/** true when the copy was never read, or a need was made or removed since */
export const copyOld = (X: Needs) =>
  O01NEEDLIST.real() && !copy.busy && (copy.st === "idle" || (copy.st === "ok" && copy.held !== heldIds(X).join(",")));

/** the requests to draw: the rows, how many there are in all, and what the copy said when it has none */
export function requests(X: Needs): { rows: CopyLine[]; total: number; st: Copy["st"]; busy: boolean } {
  const q = asked();
  if (!O01NEEDLIST.real()) {
    const all = (X.crm || []).flatMap((b, si) => (b.on || !holds(q, [b.t, b.c]) ? [] : [{ ...b, si }]));
    return { rows: all.slice(0, sampleShown), total: all.length, st: "ok", busy: false };
  }
  const held = new Set(X.needs.map(n => n.boId).filter(Boolean)),
    /* while the answer to a new search is on its way, the rows already here that match it */
    rows = copy.list.filter(r => !held.has(r.id ?? undefined) && (copy.q === q || holds(q, [r.t, r.c, r.team])));
  return {
    rows,
    total: copy.q === q ? Math.max(rows.length, copy.total) : rows.length,
    st: copy.st === "idle" ? "wait" : copy.st,
    busy: copy.busy
  };
}

export function moreRequests(K: App, X: Needs) {
  if (O01NEEDLIST.real()) return void readCopy(K, X, true);
  sampleShown += PAGE;
  K.redraw();
}

/** Makes a need of a request and opens it; in sample mode New need opens with it. */
export async function createNeed(K: App, X: Needs, r: CopyLine) {
  if (!O01NEEDLIST.real()) {
    shared.O01NNPICK = { sample: r.si };
    return K.go("o01-newneed");
  }
  const d = await copyAsk("GET", `/request?id=${encodeURIComponent(String(r.id))}`),
    q = d && d.available !== false && d.request ? d.request : null,
    client = q?.client?.name || r.c || "No client",
    known = X.needs.find(x => x.client === client),
    like: Partial<Need> = X.needs.find(Boolean) || {},
    place = q?.place || r.place,
    n = O01NEEDTPL.blank(X),
    i = X.needs.length;
  Object.assign(n, {
    need: q?.title || r.t || "New need",
    client,
    clientTeam: (q ? copyLine(q).team : r.team) || "",
    state: "running",
    started: true,
    mine: true,
    i,
    boId: r.id,
    own: newOwner(X),
    team: like.team || "",
    g: known ? known.g : Math.max(-1, ...X.needs.map(x => x.g || 0)) + 1,
    domain: known?.domain || "",
    tone: known?.tone || "soft",
    col: known ? known.col : "#aab2bd"
  });
  if (place && typeof place === "string") n.place = place;
  if (q?.text) n.jobText = String(q.text);
  if (q) n.bq = O01NEEDLIST.snapshot(q);
  O01NEEDMADE.add(n);
  X.needs.push(n);
  X.save("needs");
  O01NEEDLIST.open(K, i);
  K.go("o01-need");
}

/* ---- the first visit: no need in any tab ---- */
/** the three newest open requests of the CRM; none while they are read, or when the copy has none */
export const newest: { list: (CopyLine & { day: string })[]; total: number } = { list: [], total: 0 };
let newestAsked = false;
export async function readNewest(K: App) {
  if (newestAsked || !O01NEEDLIST.real()) return;
  newestAsked = true;
  const r = await copyAsk("POST", "/requests", { open: true, limit: 3, offset: 0, sort: "received", dir: "desc" });
  if (!r || r.available === false || !Array.isArray(r.requests) || !r.requests.length) return;
  const year = ` ${new Date().getFullYear()}`;
  newest.list = r.requests
    .slice(0, 3)
    .map((l: Parameters<typeof copyLine>[0]) => ({ ...copyLine(l), day: dayFull(l?.received).replace(year, "") }));
  newest.total = Number(r.total) || newest.list.length;
  again(K);
}
/** New need, empty or on one request of the CRM */
export function startNeed(K: App, r?: CopyLine) {
  shared.O01NNPICK = r
    ? {
        id: r.id == null ? undefined : String(r.id),
        t: r.t,
        c: r.c,
        d: r.d ? `Received ${r.d}` : "",
        place: r.place ?? undefined
      }
    : null;
  K.go("o01-newneed");
}
/** New need, on its job description step: paste a text or choose a file */
export function startFromText(K: App) {
  shared.O01NNPICK = { from: "jd" };
  K.go("o01-newneed");
  K.setState("jd");
}

/* ---- what a control does ---- */
function set(K: App, to: Partial<NeedsUi>) {
  Object.assign(ui(), to);
  if (AppStore && !AppStore.off) AppStore.save("ui.needs");
  K.redraw();
}
export function search(K: App, q: string) {
  const was = asked();
  set(K, { q });
  if (!O01NEEDLIST.real() || asked() === was) return;
  /* one question once the typing rests, not one for each letter */
  clearTimeout(typing);
  typing = setTimeout(() => readCopy(K, O01NEEDLIST.data(K)), 200);
}
export function openNeed(K: App, X: Needs, n: Need) {
  O01NEEDLIST.open(K, X.needs.indexOf(n));
  K.go("o01-need");
}
