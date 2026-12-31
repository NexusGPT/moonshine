/* Opens the app's page for a test: a person is signed in, no CRM is connected, and the store holds the given documents. The page's own files
   start in the page's order (main.ts) over them; its drawings are left out. Invented data only. A test file opens it once: the page lives in
   the globals of the process. */
import { registerHooks } from "node:module";
import { mock } from "node:test";
import { JSDOM } from "jsdom";
import { timersEndWithTests } from "../../../../scripts/lib/page-timers.ts";

/** answers: what the server says at each address, to change as the test goes. sent: the last body sent to each. */
export async function openPage(docs: { [key: string]: { v: number | string; d: unknown } }, query = "") {
  timersEndWithTests();
  const answers: { [address: string]: object } = {
    "/api/v3/boot": {
      status: 200,
      docs,
      at: {},
      me: { userId: "u-1", email: "ada@example.test" },
      crm: { status: 200, body: { mode: "real", available: false, reason: "The CRM is not connected" } },
      signin: { status: 200, body: {} },
      app: {
        connectors: {
          crm: { name: "none", label: "", state: "none" },
          messaging: { name: "harbour", label: "Harbour: sends messages", state: "ready" }
        },
        crm: { views: [] }
      }
    },
    "/api/v3/copy/clients": { available: false, empty: true, reason: "The CRM is not connected" },
    "/api/v3/people-search/status": { source: "prism" },
    "/api/v3/people-search/count": { total: 12 }
  };
  const sent: { [address: string]: string } = {};
  /** what a colleague saved meanwhile: the next save of that document is refused with it, once */
  const newer: { [address: string]: object } = {};
  const { window } = new JSDOM(`<!doctype html><body><div id="app"></div></body>`, {
    url: `http://127.0.0.1/app/ui/index.html${query}`,
    pretendToBeVisual: true
  });
  const set = (name: string, value: unknown) =>
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  Object.defineProperty(window, "matchMedia", { value: () => ({ matches: false, addEventListener() {} }) });
  for (const name of Object.getOwnPropertyNames(window))
    if (!(name in globalThis) || name === "Event" || name === "CustomEvent") set(name, window[name]);
  set("addEventListener", window.addEventListener.bind(window));
  const fetch = async (url: string, init?: { body?: string }) => {
    const { pathname } = new URL(url, window.location.href),
      a = answers[pathname];
    if (init?.body) sent[pathname] = init.body;
    /* a save the server does not take is sent again for as long as the page is open: this file would never end */
    if (pathname.startsWith("/api/v3/state/")) {
      const current = newer[pathname];
      delete newer[pathname];
      return current ? Response.json({ current }, { status: 409 }) : Response.json({ at: new Date().toISOString() });
    }
    return Response.json(a ?? {}, { status: a ? 200 : 404 });
  };
  set("fetch", fetch);
  Object.defineProperty(window, "fetch", { value: fetch, writable: true, configurable: true });
  /* the window that asks for a reason hands its question to the kit it was opened with */
  const DRAWING =
    "data:text/javascript,export const mount = () => {}; export const openAsk = async (K, q) => K.hear(q); export default () => null;";
  registerHooks({
    resolve: (name, context, next) =>
      /\.(tsx|css)$/.test(name) ? { url: DRAWING, shortCircuit: true } : next(name, context)
  });
  const clock = mock.method(globalThis, "setInterval");
  await import("../main.ts");
  /* the page reads its Inbox again each minute: a test would wait for it for ever */
  for (const { result } of clock.mock.calls) clearInterval(result);
  clock.mock.restore();
  return { answers, sent, newer, window };
}
