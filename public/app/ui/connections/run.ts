/* What the buttons of Connections do: Test all, Connect (the connector's own window, ../connector-window.ts), Stop using it, and
   the person's own sign-in once messaging works. A key is typed in the connector's window only: it is never kept in this
   page and never logged. */
import type { App } from "../../../../src/screen-types.ts";
import { APP } from "../../_kit/app.ts";
import { connectPart, keepOwn } from "../connect-part.ts";
import { stillSending } from "../connector-pick.ts";
import { canTest } from "../connector-row.ts";
import { windowKit } from "../connector-window.ts";
import { keepRefusedStart } from "../crm-copy-state.ts";
import { messagingService, offerSignIn } from "../own-account.ts";
import { type Card, CONN } from "../screen-connections.ts";
import { APPBRAND, APPSERVICE } from "../words.ts";

const { N, ME, COPY, OFFLINE, API, cards, choices, here, keyOf, load, loadMe, nameOf, post, redraw, safeMsg, why } =
  CONN;

/** The row is drawn again after a window or a test: the focus goes back to its button, whatever the button says now. */
function toRow(k: string) {
  const b = document.querySelector(
    `[data-cx-tile="${CSS.escape(k)}"] [data-cx-open], [data-cx-tile="${CSS.escape(k)}"] [data-cx-try]`
  );
  if (b instanceof HTMLElement && !document.querySelector("[data-ck-veil]")) b.focus({ preventScroll: true });
}

/** A test of the key the server keeps; the row says how it went by its own state. `quietly`: a test that passes changes nothing and writes
    nothing (it is not the person asking), one that fails is told as any other. */
async function test(c: Card, quietly = false) {
  const k = keyOf(c);
  if (N.busy[k]) return;
  N.busy[k] = true;
  N.says[k] = "";
  redraw();
  if (OFFLINE) {
    await new Promise(r => setTimeout(r, 300));
    N.busy[k] = false;
    N.says[k] = "Sample: no server is asked, nothing was tested.";
    return redraw();
  }
  const r = await post(`${API}/${encodeURIComponent(c.kind)}/${encodeURIComponent(c.name)}/test`);
  N.busy[k] = false;
  if (quietly && r.status === 200 && r.j?.state === "connected") return redraw();
  if (r.status === 200 && r.j) await keepOwn(c, r.j.state === "connected", "test");
  else
    N.says[k] =
      r.status === 0
        ? `${APPBRAND.name}'s server does not answer. Check that it runs, then try again.`
        : why(r, "The test could not run here.");
  return load();
}

/** "Try again" on a row whose service gave no answer. */
export const tryAgain = (c: Card) => test(c).then(() => toRow(keyOf(c)));

export async function testAll(K: App) {
  if (N.all || !N.cards) return;
  const list = N.cards.filter(canTest);
  if (!list.length) return K.toast("Nothing is connected yet.");
  N.all = { done: 0, of: list.length };
  redraw();
  for (const c of list) {
    await test(c);
    N.all.done++;
    redraw();
  }
  /* as their tests went: a copy that was refused is none */
  const failed = N.cards.filter(c => canTest(c) && c.state === "failed").length;
  N.all = null;
  K.toast(`${list.length} tested: ${failed ? `${failed} failed` : "all connected"}`);
  redraw();
}

/** Another service changes the names, the sample line and the people shown too, so the page is read again: at once, or when the
    person is back here with no window open, for they may be typing. */
export function readAgain() {
  if (!N.stale || !here() || document.querySelector("[data-ck-veil]")) return false;
  N.stale = false;
  keepRefusedStart();
  location.reload();
  return true;
}
/** Messaging was connected just now: the person's own sign-in comes next. */
export const nextStep = () =>
  offerSignIn({
    kit: windowKit,
    me: () => loadMe().then(() => ME.d),
    network: APPSERVICE.networkHead,
    service: messagingService(cards()) || APPSERVICE.messagingHead,
    signIn: CONN.signIn
  });
/** Opens the connector's own window. Connected changes the row there and then. */
export function connect(c: Card, start?: string) {
  const k = keyOf(c);
  N.says[k] = "";
  /* the demo has no list of services to pick from: the window is that of the service pressed */
  const card = OFFLINE && start ? { ...c, name: start, state: "not connected" } : c;
  return connectPart(c.kind, {
    held: { card, admin: !!N.me?.admin, choices: choices() },
    redraw,
    say: safeMsg,
    start,
    demo: OFFLINE,
    async answered(a) {
      /* "Copy now" in the window: started before the page is read again, and its row says how it goes */
      if (a.copy) await COPY.start(a.told ? "first" : "manual");
      N.stale ||= a.changed;
      if (readAgain()) return;
      if (a.result === "connected" && !a.copy) APP.toast(`${nameOf(c)}: connected`);
      if (a.result === "unopened") N.says[k] = "Its window could not open here. Try again.";
      await load();
      if (a.result === "failed") return;
      if (c.kind === "messaging") await nextStep();
      toRow(k);
    }
  });
}

/** "Stop using it" on a row: its words show, with the button that does it; null puts them away. */
export function leave(kind: string | null) {
  N.leaving = kind ? { kind, problem: "" } : null;
  redraw();
}
/** Real sending, on or off. Off pauses what the service still sends by itself. */
export async function turnSending(on: boolean) {
  const fallback = "Real sending could not be changed. Try again.";
  try {
    const r = await fetch(`${API}/live-sends`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ on })
    });
    const j = await r.json();
    if (!r.ok) return APP.toast(safeMsg(j?.error?.message, fallback));
    N.sending = { on: j.on, by: j.by };
    APPSERVICE.live = j.on;
    APP.toast(j.sending ? stillSending(j.sending) : `Real sending is ${j.on ? "on" : "off"}`);
  } catch {
    APP.toast(fallback);
  } finally {
    N.turning = false;
    redraw();
  }
}
export async function stopUsing(kind: string) {
  const problem = await choices().stop(kind);
  if (!problem) return;
  N.leaving = { kind, problem };
  redraw();
}

/* Only a service whose test costs nothing is tested when the page opens. Prism's tests read its balance and its account list, and are
   free; some other services charge a credit for a test, and a test of a service that is not connected asks nobody. Opened again within a
   minute, the answers of the last check stand. */
const FREE_TEST = new Set(["prism"]);
const CHECK_EVERY_MS = 60_000;
let checkedAt = 0;
/** Opening Connections tests what is connected and free to test, one row after the other, with no toast and nothing else held: each row says how it went. */
export async function checkOnOpen() {
  if (OFFLINE || N.all || Date.now() - checkedAt < CHECK_EVERY_MS) return;
  const rows = (N.cards ?? []).filter(c => FREE_TEST.has(c.name) && canTest(c) && c.state === "connected");
  if (!rows.length) return; /* the cards are not read yet, or nothing is to be tested: the minute is not used */
  checkedAt = Date.now();
  for (const c of rows) await test(c, true);
}
