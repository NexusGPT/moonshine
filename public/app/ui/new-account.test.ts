/* What a new agency sees after a reload: a person is signed in, no CRM is connected, and no people document was saved yet. The page's
   own files start in the page's order (main.ts) over stored documents; its drawings are left out. Invented data only.
   Run: node --test public/app/ui/new-account.test.ts */
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { mock, test } from "node:test";
import { JSDOM } from "jsdom";

const needOf = (need: string, client: string, more: object = {}) => ({
  need,
  client,
  state: "running",
  own: [],
  closes: "",
  started: true,
  ...more
});
const docs = {
  "ui.people": {
    v: 1,
    d: { added: [{ id: "app-1", name: "Ysolde Marsh", short: "Ysolde Marsh", initials: "YM", source: "manual" }] }
  },
  "x.found.0": {
    v: "1.2",
    d: { "7": { person: { name: "Neliah Brustor", years_total: 0, positions: [] }, search: "Planners" } }
  },
  "x.needs": {
    v: "1.2",
    d: [
      needOf("Data engineer", "Harbour Works", { added: [{ id: "app-1", s: 1, at: "2026-12-10T09:00:00.000Z" }] }),
      needOf("Site planner", "harbour works", { state: "paused" }),
      needOf("Quay foreman", "Harbour Works", {
        state: "closed",
        closed: { outcome: "us", at: "2026-12-04T09:00:00.000Z" }
      }),
      needOf("Welder", "Tidemark", { own: [{ n: "Ada", i: "A", ind: [] }] }),
      needOf("Buyer", "No client")
    ]
  }
};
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
  url: "http://127.0.0.1/app/ui/index.html",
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
Object.defineProperty(window, "fetch", { value: fetch });
/* the window that asks for a reason hands its question to the kit it was opened with */
const DRAWING =
  "data:text/javascript,export const mount = () => {}; export const openAsk = async (K, q) => K.hear(q); export default () => null;";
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
    ["Ysolde Marsh", "Neliah Brustor"]
  );
  assert.deepEqual(
    members(APP)
      .get(0)
      ?.map(m => X.needs[m.n].need),
    ["Data engineer"]
  );
  assert.ok(find(APP, "ysolde").some(r => r.label === "Ysolde Marsh"));
});

test("people who join a sequence are asked about for its own need alone, the only one it writes for", async () => {
  const { O01REASON } = await import("./reason.ts"),
    X = data(APP),
    [first] = X.needs,
    own = { ...first, need: "Planner", i: X.needs.length },
    asked: string[][] = [],
    K = { ...APP, hear: (q: { needs: { n: { need: string } }[] }) => void asked.push(q.needs.map(x => x.n.need)) };
  X.needs.push(own);
  await O01REASON.askSequence(K, X, [APP.P[0]], "Planners", own);
  await O01REASON.askSequence(K, X, [APP.P[0]], "For no need");
  X.needs.pop();
  assert.deepEqual(asked[0], ["Planner"]);
  assert.ok(asked[1].includes("Data engineer") && asked[1].includes("Planner"), "one for no need asks for which");
});

test("a person typed by hand was not found by the people search", async () => {
  const { sourceOf, sources } = await import("./people/members.ts");
  assert.deepEqual(
    APP.P.map(p => sources()[sourceOf(APP, p)].label),
    ["Typed by hand", "People search"]
  );
});

test("the search box and the list of needs find a name typed without its accents", async () => {
  const { found, ui } = await import("./needs-list.ts"),
    X = data(APP),
    p = APP.P[0],
    was = p.short;
  p.short = "Ysolde Çelik";
  assert.ok(find(APP, "celik").some(r => r.label === "Ysolde Çelik"));
  p.short = was;
  ui().q = "celik";
  assert.deepEqual(
    found([{ ...X.needs[0], client: "Çelik Works" }, X.needs[1]]).map(n => n.client),
    ["Çelik Works"]
  );
  ui().q = "";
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

test("with no CRM the clients are the ones the needs name, each with its needs, their people and the last day something was stored", async () => {
  const list = await import("./clients/list.ts");
  list.enter(APP, "loaded");
  while (list.S.phase === "reading") await new Promise(r => setTimeout(r, 5));
  assert.deepEqual(
    list
      .table()
      .look()
      .shown.map(c => c.name),
    ["Harbour Works", "Tidemark"]
  );
  const { ownClient, statesOf, stateOf } = await import("./clients/own.ts"),
    client = ownClient(APP, "harbour works");
  assert.ok(client, "its own page is found too");
  assert.deepEqual(
    [statesOf(client), client.people, client.last],
    ["1 open, 1 paused, 1 closed", 1, "2026-12-10T09:00:00.000Z"]
  );
  assert.deepEqual(client.needs.map(stateOf), ["Open", "Paused", "Filled by us"]);
  assert.equal(ownClient(APP, "Tidemark")?.last, null, "nothing stored, nothing said");
});

test("Home says that the person's own account is not connected, or has to be signed in again, and Connections is where they do", async () => {
  const { openHome, setup } = await import("./setup-card.ts"),
    { readAnew, SETUP_URL } = await import("./read-ahead.ts"),
    part = { state: "connected", account: null, testAccount: false, logo: null, logos: [] },
    parts = { crm: part, "people-search": part, messaging: part, "ai-steps": part },
    steps = { crm: true, search: true, messaging: true, ai: true, need: true },
    own = (state: string) => {
      answers["/api/screens/connect-signin"] = { data: { state, ready: true, product: "LinkedIn" } };
    },
    heard = () =>
      new Promise(r => {
        window.addEventListener("o01conn", r, { once: true });
        setTimeout(r, 500);
      }),
    opened = async (admin: boolean) => {
      answers[SETUP_URL] = admin ? { admin, steps, skipped: [], parts, copy: null, sample: false } : { admin };
      await readAnew(SETUP_URL);
      const told = heard();
      openHome({ redraw() {} }, () => {});
      await told;
      return setup()?.rows.map(r => [r.said?.words, r.act?.says, r.act?.go]);
    };
  window.document.body.dataset.cur = "o01-home";
  own("not connected");
  const first = [["Your own account: not connected", "Connect", "o01-connections"]];
  assert.deepEqual(await opened(true), first);
  assert.deepEqual(await opened(false), first, "a colleague who sets nothing up is told too");
  own("stopped");
  assert.deepEqual(await opened(true), [
    ["Your own account: needs signing in again", "Sign in again", "o01-connections"]
  ]);
  own("connected");
  const told = heard();
  mock.timers.enable({ apis: ["setTimeout"] });
  window.document.dispatchEvent(new CustomEvent("app:signing-in", { detail: Date.now() + 60_000 }));
  mock.timers.tick(5000);
  await told;
  mock.timers.reset();
  assert.equal(setup(), null, "signed in: nothing is left to do");
});

test("a found person kept with 0 for years nobody knew has none", async () => {
  const { about } = await import("./people/columns.ts"),
    p = APP.P.find(x => x.name === "Neliah Brustor");
  assert.equal(p?.years_total, null);
  assert.equal(about.years({ id: 1, p }), "");
});

test("a person who takes another name keeps the needs they own; a refused name changes nothing", async () => {
  const { start } = await import("./team-list.ts"),
    { saveName } = await import("./shell/account-save.ts"),
    { isMine } = await import("./need-owner.ts"),
    { who } = await import("./shell/who.ts"),
    X = data(APP),
    welder = X.needs[3];
  start();
  const K = { ...APP, redraw() {} };
  answers["/api/actions/change-name"] = { ok: false, error: { message: "Someone else here has this name already." } };
  assert.equal(await saveName(K, "Bo Harrow"), "Someone else here has this name already.");
  assert.deepEqual([who(APP, true).name, isMine(X, welder)], ["Ada", true]);
  answers["/api/actions/change-name"] = { ok: true };
  assert.equal(await saveName(K, "Ada Quill"), null);
  assert.deepEqual([who(APP, true).name, isMine(X, welder)], ["Ada Quill", true]);
  assert.deepEqual(welder.own, [{ n: "Ada Quill", i: "AQ", ind: [] }]);
  assert.equal(APP.T.members.find(m => m.me)?.n, "Ada Quill");
});

test("skipped after they were found, a person stays found; put into a sequence they are selected, and written to they count in that week", async () => {
  const { DASH, O01FIG } = await import("./screen-dash.ts"),
    { putAt } = await import("./need-join.ts"),
    { AppStore } = await import("./store.ts"),
    home = await import("./screen-home.ts"),
    X = data(APP),
    n = X.needs[3],
    at = new Date().toISOString(),
    [found, skipped, written, other] = ["found", "skipped", "written", "other"].map(id => ({
      ...APP.P[0],
      id,
      name: id,
      short: id
    })),
    counts = () => O01FIG.needCounts(APP, n),
    week = () => home.weeks(APP, X)?.all.at(-1)?.n ?? 0;
  APP.P.push(found, skipped, written, other);
  n.added = [found, skipped, written].map(p => ({ id: p.id, s: 0, sc: null, at }));
  assert.deepEqual(counts(), [3, 0, 0, 0, 0, 0]);
  Object.assign(skipped, { o01skip: { 3: { reason: "", at: 1 } } });
  assert.deepEqual(counts(), [3, 0, 0, 0, 0, 0], "found all the same");
  assert.deepEqual(DASH.now([n], "all"), [2, 0, 0, 0, 0, 0], "and at no step now");
  const run: object = { steps: { 0: { ch: "inv", on: at, dry: false } } },
    before = week();
  Object.assign(
    AppStore.get("x.sequences", () => ({}), 1),
    {
      list: [
        { id: "s-1", name: "First", need: 3, state: "active", steps: [{ ch: "inv", d: 0, b: "" }], own: [0], people: 1 }
      ],
      enrolled: { "s-1": ["written"] },
      runs: { "s-1": { written: run } },
      tests: []
    }
  );
  assert.deepEqual(counts(), [3, 1, 1, 0, 0, 0]);
  assert.equal(week(), before + 1, "no day of a choice was kept: the first message's counts");
  Object.assign(run, { stopped: "said no" });
  assert.deepEqual(counts(), [3, 1, 1, 1, 0, 0], "a no is a reply");
  putAt(APP, X, n, [found, skipped, written, other], 1);
  assert.deepEqual(counts(), [4, 4, 1, 1, 0, 0], "in the need, selected, and nobody taken back a step");
  DASH.read(APP, "");
  assert.deepEqual(DASH.now([n], "all"), [0, 3, 0, 1, 0, 0]);
  assert.equal(week(), before + 4);
});

test("with no CRM nobody is offered a place in one; with one they are", async () => {
  const { crmHere } = await import("./people/members.ts"),
    { APPBOOT } = await import("./store.ts"),
    crm = APPBOOT?.app?.connectors?.crm;
  assert.ok(crm);
  assert.equal(crmHere(APP), false);
  Object.assign(crm, { state: "ready" });
  assert.equal(crmHere(APP), true);
  Object.assign(crm, { state: "none" });
});

test("a team whose name ends in team is not called one twice", async () => {
  const { teamCalled, who } = await import("./shell/who.ts"),
    { O01ME } = await import("./data.ts");
  assert.deepEqual(["Harbour", "Harbour team"].map(teamCalled), ["Harbour team", "Harbour team"]);
  Object.assign(O01ME, { role: "Team lead", team: "Harbour team" });
  assert.equal(who(APP, true).sub, "Team lead · Harbour team");
});

test("two people save at once: everybody found keeps their name, and a person the colleague found shows once their record is read", async () => {
  const { AppStore } = await import("./store.ts"),
    X = data(APP),
    p = APP.P.find(x => x.xf && x.name === "Neliah Brustor");
  assert.ok(p);
  X.save("data");
  await AppStore.flush();
  const { v, d } = JSON.parse(sent["/api/v3/state/data"]).value,
    line = (id: string, more: object) => ({
      ...{ id, pdl: true, xf: 1, name: null, positions: [], languages: [], skills: [], education: [] },
      ...{ evaluation: [], to_check: [], ...more }
    });
  newer["/api/v3/state/data"] = {
    at: new Date().toISOString(),
    value: {
      v,
      d: {
        ...d,
        people: [
          ...d.people.map((x: { id: string }) => (x.id === "7" ? { ...x, o01st: { "1": 3 } } : x)),
          line("8", { o01st: { "0": 1 } })
        ]
      }
    }
  };
  p.o01st = { ...p.o01st, "0": 2 };
  X.save("data");
  await AppStore.flush();
  assert.equal(p.name, "Neliah Brustor");
  assert.deepEqual(p.o01st, { "0": 2, "1": 3 }, "what each of them set is kept");
  assert.ok(
    APP.P.every(x => x.name),
    "nobody without a name is listed"
  );
  await AppStore.flush();
  const saved = JSON.parse(sent["/api/v3/state/data"]).value.d.people.filter((x: { id: string }) => x.id === "8");
  assert.equal(saved.length, 1, "the colleague's person is written back as read");
});
