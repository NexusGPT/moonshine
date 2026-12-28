/* What a new agency sees after a reload: a person is signed in, no CRM is connected, and no people document was saved yet. The page's
   own files start in the page's order (main.ts) over stored documents; its drawings are left out. Invented data only.
   Run: node --test public/app/ui/new-account.test.ts */
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { JSDOM } from "jsdom";

const need = { need: "Data engineer", client: "Harbour Works", state: "running", own: [], closes: "", started: true };
const docs = {
  "ui.people": { v: 1, d: { added: [{ id: "app-1", name: "Ysolde Marsh", short: "Ysolde Marsh", initials: "YM" }] } },
  "x.needs": { v: "1.2", d: [{ ...need, added: [{ id: "app-1", s: 1, at: "2026-12-10T09:00:00.000Z" }] }] }
};
const answers: { [address: string]: object } = {
  "/api/v3/boot": {
    status: 200,
    docs,
    at: {},
    me: { userId: "u-1", email: "ada@example.test" },
    crm: { status: 200, body: { mode: "real", available: false, reason: "The CRM is not connected" } },
    signin: { status: 200, body: {} },
    app: { connectors: { crm: { name: "none", label: "", state: "none" } }, crm: { views: [] } }
  },
  "/api/v3/people-search/status": { source: "prism" },
  "/api/v3/people-search/count": { total: 12 }
};
const sent: { [address: string]: string } = {};
const { window } = new JSDOM(`<!doctype html><body><div id="app"></div></body>`, {
  url: "http://127.0.0.1/app/ui/index.html",
  pretendToBeVisual: true
});
const set = (name: string, value: unknown) =>
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
Object.defineProperty(window, "matchMedia", { value: () => ({ matches: false, addEventListener() {} }) });
for (const name of Object.getOwnPropertyNames(window))
  if (!(name in globalThis) || name === "Event" || name === "CustomEvent") set(name, window[name]);
set("addEventListener", window.addEventListener.bind(window));
set("fetch", async (url: string, init?: { body?: string }) => {
  const { pathname } = new URL(url, window.location.href),
    a = answers[pathname];
  if (init?.body) sent[pathname] = init.body;
  return Response.json(a ?? {}, { status: a ? 200 : 404 });
});
const DRAWING = "data:text/javascript,export const mount = () => {}; export default () => null;";
registerHooks({
  resolve: (name, context, next) =>
    /\.(tsx|css)$/.test(name) ? { url: DRAWING, shortCircuit: true } : next(name, context)
});
await import("./main.ts");
const { APP } = await import("../_kit/app.ts"),
  { data, members } = await import("./people/members.ts"),
  { find } = await import("./shell/search.ts");

test("a person added by hand is still there after a reload: on People, in the need they were added to and in the search box", () => {
  const X = data(APP);
  assert.deepEqual(
    APP.P.map(p => p.name),
    ["Ysolde Marsh"]
  );
  assert.deepEqual(
    members(APP)
      .get(0)
      ?.map(m => X.needs[m.n].need),
    ["Data engineer"]
  );
  assert.ok(find(APP, "ysolde").some(r => r.label === "Ysolde Marsh"));
});

test("New search: a sentence that asks for Dutch and English asks for both, in the count and in the search that is kept", async () => {
  const { M } = await import("./search/state.ts"),
    { readText } = await import("./search/run.ts"),
    { addRead } = await import("./search/sentence.ts"),
    X = data(APP),
    said = async (text: string) => {
      delete sent["/api/v3/people-search/count"];
      readText(APP, text);
      while (!M.read?.count?.total) await new Promise(r => setTimeout(r, 5));
      return JSON.parse(sent["/api/v3/people-search/count"]).criteria.fields.lang.when;
    };
  assert.equal(await said("planners in Antwerp, Belgium who speak Dutch or English"), undefined);
  assert.equal(await said("planners in Antwerp, Belgium who speak Dutch and English"), "all");
  const kept = X.searches[addRead(X)];
  assert.deepEqual(kept.when, { lang: "all" });
});
