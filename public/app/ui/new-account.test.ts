/* What a new agency sees after a reload: a person is signed in, no CRM is connected, and no people document was saved yet. The page's
   own files start in the page's order (main.ts) over stored documents; its drawings are left out. Invented data only.
   Run: node --test public/app/ui/new-account.test.ts */
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { openPage } from "./tests/open-page.ts";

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
const { answers, sent, newer, window } = await openPage(docs);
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

test("a search made today is dated by the agency's clock, whatever the day is where its reader sits", async () => {
  const { addRead } = await import("./search/sentence.ts"),
    X = data(APP),
    home = process.env.TZ,
    today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Europe/Brussels" });
  /* at any hour, it is another day than in Brussels in one of these two */
  for (const zone of ["Pacific/Kiritimati", "Pacific/Pago_Pago"]) {
    process.env.TZ = zone;
    assert.equal(X.searches[addRead(X)].sched, `Once, ${today}`, zone);
  }
  process.env.TZ = home ?? "";
  if (home === undefined) delete process.env.TZ;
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
  assert.deepEqual(DASH.now([n]), [2, 0, 0, 0, 0, 0], "and at no step now");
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
  DASH.read(APP);
  assert.deepEqual(DASH.now([n]), [0, 3, 0, 1, 0, 0]);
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

test("a first search says it starts the moment it is asked, and the need keeps what the people search said of each person", async () => {
  const { firstRun } = await import("./newneed/run.ts"),
    { S } = await import("./newneed/state.ts"),
    { readSearchForm } = await import("./newneed/search.ts"),
    { fitIn } = await import("./need-people.ts"),
    X = data(APP),
    n = X.needs[2],
    seen: (boolean | undefined)[] = [],
    draw = mock.method(APP, "redraw", () => seen.push(S.frun?.busy)),
    fit = { score: 92, reason: "Builds quays and speaks French." };
  answers["/api/v3/people-search/run"] = {
    ...{ runId: "run-invented", status: "done", at: "2026-12-10T09:00:00.000Z", source: "prism" },
    people: [
      { id: "per_1", name: "Orsolya Fenwick", fit: { score: 21, reason: null, checks: [] } },
      { id: "per_2", name: "Tamsin Okoro", fit: { ...fit, checks: [] } },
      { id: "per_3", name: "Leopold Quist" }
    ]
  };
  X.searches.push(JSON.parse(JSON.stringify({ name: "Quay foreman", need: 2, max: 6, state: "Not run yet" })));
  const srch = readSearchForm({ keywords: [{ concept: "Quay", en: ["quay"] }] });
  Object.assign(S, { first: "now", created: true, madeAt: X.searches.length - 1, frun: null, srch });
  document.body.dataset.cur = "o01-newneed";
  const run = firstRun(APP, n);
  assert.deepEqual(seen, [true], "drawn before the people search answers");
  await run;
  draw.mock.restore();
  Object.assign(S, { created: false, srch: null });
  const found = (n.added ?? []).map(a => APP.P.find(p => typeof a === "object" && p.id === a.id));
  assert.deepEqual(
    found.map(p => p && fitIn(n, p)?.score),
    [21, 92, undefined]
  );
  const [, best] = JSON.parse(JSON.stringify(n.added));
  assert.deepEqual(best.fit, fit, "saved with the need, so it is there after a reload");
});

test("a search run twice keeps the people of both runs after a reload, and only those of the last one are new; Skip puts a person out of its need", async () => {
  const { HELD, R, pid } = await import("./searches/base.ts"),
    { model } = await import("./searches/model.ts"),
    { addPeople } = await import("./searches/need-add.ts"),
    { skip } = await import("./searches/people-moves.ts"),
    { peopleTable } = await import("./searches/people-table.ts"),
    { settle } = await import("./searches/visit.ts"),
    { O01NEEDPPL } = await import("./screen-need.ts"),
    X = data(APP),
    at = "2026-12-11T09:00:00.000Z",
    [first, second, third] = ["first", "second", "third"].map(id => ({
      ...APP.P[0],
      id,
      name: id,
      short: id,
      xf: 1,
      pdl: true
    })),
    n = X.needs[3];
  APP.P.push(first, second, third);
  X.searches.push(
    JSON.parse(
      JSON.stringify({
        ...{ name: "Bridge planner", need: 3, src: "LinkedIn", at, runIn: true, ok: { at, by: "Ada Quill" } },
        run: { id: "run-late", prev: ["run-early"], status: "done", taken: 1, total: 1 }
      })
    )
  );
  const sx = X.searches.length - 1;
  n.added = [first, second, third].map((p, i) => ({
    id: p.id,
    s: 0,
    sc: null,
    at,
    sx,
    run: i < 2 ? "run-early" : "run-late"
  }));
  HELD.m = undefined;
  const S = model(APP).L[sx],
    names = (view: string) => {
      const T = peopleTable(APP, S);
      T.view(view);
      return T.look().shown.map(p => p.id);
    };
  assert.deepEqual(
    S.people.map(p => p.id),
    ["first", "second", "third"]
  );
  assert.deepEqual([S.people.filter(S.isNew).map(p => p.id), S.fresh], [["third"], 1]);
  Object.assign(R, { sel: sx, person: pid(APP, first) });
  assert.equal(new Set(S.people.map(p => pid(APP, p))).size, 3, "each line opens its own person");
  X.open = X.needs[2];
  settle(APP, true);
  assert.equal(X.open, n, "the search opened from another need opens its own");
  names("all");
  skip(APP);
  assert.equal(R.person, pid(APP, second), "the next person opens");
  assert.deepEqual([names("all"), names("skipped")], [["second", "third"], ["first"]]);
  assert.deepEqual(
    O01NEEDPPL.of(n).people.map(p => p.id),
    ["second", "third"],
    "out of the people of the need too"
  );
  R.person = pid(APP, first);
  skip(APP, false);
  assert.deepEqual(names("review"), ["first", "second", "third"]);
  skip(APP);
  addPeople(APP, n, [first], { s: 1 });
  assert.deepEqual([names("skipped"), names("review")], [[], ["second", "third"]], "selected, so no longer skipped");
});

test("two searches of one name each count the people they brought, in the need that is open and in another", async () => {
  const { O01NEEDSRCH } = await import("./screen-need.ts"),
    X = data(APP),
    n = X.needs[3],
    one = X.searches.find(s => s.name === "Bridge planner"),
    two = JSON.parse(JSON.stringify({ ...one, run: { id: "run-twin", status: "done", taken: 1, total: 1 } })),
    last = n.added?.at(-1);
  assert.ok(one && last);
  X.searches.push(two);
  Object.assign(last, { sx: X.searches.length - 1, run: "run-twin", search: "Bridge planner" });
  for (const p of APP.P) if (["first", "second", "third"].includes(String(p.id))) p.search = "Bridge planner";
  const counts = () => [one, two].map(s => O01NEEDSRCH.people(n, s));
  X.open = n;
  assert.deepEqual(counts(), [2, 1]);
  X.open = X.needs[2];
  assert.deepEqual(counts(), [2, 1]);
  // a draft taken out of the list moved another search to that place: the name says who found them
  X.searches.splice(X.searches.length - 1, 0, { ...two, name: "Other", run: undefined });
  Object.assign(last, { run: undefined });
  assert.deepEqual(counts(), [3, 0]);
});

test("a search that has not run lists nobody, though earlier ones of the same name found people, in its need or in another", async () => {
  const { HELD } = await import("./searches/base.ts"),
    { model } = await import("./searches/model.ts"),
    X = data(APP),
    name = "Select manually, Prism",
    [found] = APP.P.filter(p => p.id === "first"),
    was = { all: X.searches.length, added: X.needs[3].added, search: found.search },
    crit = { name, src: "LinkedIn", at: "2026-12-11T09:00:00.000Z" },
    people = (at: number) => {
      HELD.m = undefined;
      return model(APP)
        .L.find(s => s.at === at)
        ?.people.map(p => p.id);
    },
    add = (o: object) => X.searches.push(JSON.parse(JSON.stringify({ ...crit, ...o }))) - 1;
  found.search = name;
  const ran = add({ need: 3, last: "2026-12-11T09:00:00.000Z" }),
    mark = { id: "first", s: 0, sc: null, at: crit.at, search: name };
  X.needs[3].added = [{ ...mark, sx: ran }];
  const fresh = [add({ need: 3 }), add({ need: 2 })];
  assert.deepEqual([ran, ...fresh].map(people), [["first"], [], []]);
  X.needs[3].added = [mark];
  assert.deepEqual([ran, ...fresh].map(people), [["first"], [], []], "a mark of before the place was kept");
  X.searches.length = was.all;
  X.needs[3].added = was.added;
  found.search = was.search;
  HELD.m = undefined;
});

test("a later search of a need, its criteria picked by hand, still asks for all of what the job text asked for", async () => {
  const { S } = await import("./newneed/state.ts"),
    { create } = await import("./newneed/create.ts"),
    { readSearchForm } = await import("./newneed/search.ts"),
    { M } = await import("./search/state.ts"),
    { run } = await import("./search/run.ts"),
    X = data(APP),
    srch = readSearchForm({
      languages: ["French", "Dutch"],
      keywords: [
        { concept: "Quay", en: ["quay", "wharf"] },
        { concept: "Crane", en: ["crane"] }
      ]
    });
  Object.assign(S, { title: "Crane planner", client: "Harbour Works", first: "later", srch, jd: "" });
  X.sgFor = create();
  APP.S.view = "o01-search";
  const manual = () => {
      APP.setState("manual");
      run(APP);
      return [M.read?.kg, M.read?.when?.lang];
    },
    words = X.groups.find(g => g.id === "key");
  assert.deepEqual(manual(), [[["quay", "wharf"], ["crane"]], "all"]);
  words?.inc.splice(words.inc.indexOf("wharf"), 1);
  assert.deepEqual(manual()[0], [["quay"], ["crane"]]);
  words?.inc.splice(0);
  assert.equal(manual()[0], null);
});

/** the need a colleague and the reader work on, open, with one more person in it, and what the app's database holds of a conversation with them */
const talking = async () => {
  const { INBOX, O01INBOX } = await import("./screen-inbox.ts"),
    { O01SEQ } = await import("./screen-sequences.ts"),
    X = data(APP),
    [n] = X.needs,
    p = { ...APP.P[0], id: "app-7", name: "Kaat Merel", short: "Kaat Merel" },
    message = (direction: string, day: string, text: string) => ({
      direction,
      at: `2026-12-${day}T09:00:00.000Z`,
      text
    }),
    messages = [
      message("out", "14", "Would you like to hear more?"),
      message("in", "15", "Yes, gladly."),
      message("out", "16", "Good, I will call you.")
    ],
    thread = (id: string, who: string, last: object) => ({
      kind: "thread",
      threadId: id,
      person: { id: who },
      connectionId: "c-1",
      product: "LinkedIn",
      lastMessage: last
    });
  if (!APP.P.some(x => x.id === p.id)) {
    APP.P.push(p);
    n.added = [...(n.added ?? []), { id: p.id, s: 1, at: "2026-12-10T09:00:00.000Z" }];
  }
  X.open = n;
  answers["/api/screens/inbox"] = {
    status: 200,
    data: {
      items: [thread("t-ysolde", "app-1", message("in", "20", "Not me.")), thread("t-kaat", "app-7", messages[2])],
      accounts: [{ connectionId: "c-1" }],
      openThread: { messages }
    }
  };
  O01SEQ.wrote = id =>
    id === "app-7" ? [{ need: 0, at: Date.parse("2026-12-14T09:00:00.000Z"), answered: false }] : [];
  INBOX.readAgain(APP);
  O01INBOX.threads(APP);
  while (INBOX.reading() === "wait") await new Promise(r => setTimeout(r, 5));
  assert.equal(INBOX.reading(), "ok");
  return { n, person: APP.P.find(x => x.id === p.id) ?? p };
};

test("the page of a person asks for all that was said with them, not the last message alone", async () => {
  const { messagesWith } = await import("./replies-waiting.ts"),
    { enter } = await import("./person/state.ts");
  const { person } = await talking(),
    said = () => messagesWith(APP, APP.idx(person)).map(m => m.text);
  assert.deepEqual(said(), ["Good, I will call you."], "the list of conversations holds the last one");
  enter(APP, "loaded", person);
  await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(said(), ["Would you like to hear more?", "Yes, gladly.", "Good, I will call you."]);
});

test("Conversation on a person opens theirs, not the one the Inbox had open", async () => {
  const { person } = await talking(),
    { INBOX, O01INBOX } = await import("./screen-inbox.ts");
  INBOX.go(APP, "t-ysolde");
  O01INBOX.openWith(APP, APP.idx(person));
  assert.equal(INBOX.open(APP, "")?.id, "t-kaat");
});

test("with real sending on, a person of a need is answered in the Inbox: the box of a dry run is not drawn", async () => {
  const { person } = await talking(),
    { talkOf } = await import("./profile/talk.ts"),
    { APPSERVICE } = await import("./words.ts"),
    was = APPSERVICE.live;
  APPSERVICE.live = false;
  assert.deepEqual([talkOf(APP, person).draft, !!talkOf(APP, person).inbox], ["", false]);
  APPSERVICE.live = true;
  assert.deepEqual([talkOf(APP, person).draft, talkOf(APP, person).inbox], [null, true]);
  APPSERVICE.live = was;
});

test("a need says the last thing that happened to a person, a message too, and the day they joined it", async () => {
  const { person, n } = await talking(),
    { O01NEEDPAGE: P } = await import("./screen-need.ts");
  assert.equal(P.addedDay(person), "10 December 2026");
  assert.equal(P.lastSaid(person), "Contacted 16 December 2026");
  assert.equal(P.lastSaid(APP.P[0]), "Added 10 December 2026", `nobody wrote to them about ${n.need}`);
});

test("a good word about a person who is further along keeps their step", async () => {
  const { person } = await talking(),
    { O01NEEDPAGE: P } = await import("./screen-need.ts"),
    i = APP.idx(person),
    step = P.stepOf(person);
  assert.ok(step > 1, `at step ${step}`);
  P.askReason(i, "yes");
  assert.ok(P.Q.rs);
  P.Q.rs.reason.text = "Knows the port";
  P.saveReason();
  assert.deepEqual([P.stepOf(person), !!P.skipped(person)], [step, false]);
});

test("two colleagues who each add a criterion give them their own ids: the save of one does not take the other's place", () => {
  const X = data(APP);
  assert.notEqual(X.critNewId(), X.critNewId(), "nothing was saved in between, as on two pages");
});

test("a note stays on a person once they are in the CRM", async () => {
  const { addNote, notesOf } = await import("./person-notes.ts"),
    p = { ...APP.P[0] };
  addNote(APP, p, true, "Prefers to be called after six");
  const said = () => notesOf(APP, p, true, []).map(n => n.t);
  assert.deepEqual(said(), ["Prefers to be called after six"]);
  p.bo = { ...p.bo, id: "crm-31" };
  assert.deepEqual(said(), ["Prefers to be called after six"]);
});

test("a need with more reasons than the server reads at once sends the newest", async () => {
  const { O01REASON } = await import("./reason.ts"),
    n = data(APP).needs[2],
    said = (text: string) => O01REASON.save(n, APP.P[0], "no", { good: [], weak: [], new: [], text });
  for (let i = 1; i <= 503; i++) said(`Reason ${i}`);
  const asked = () => JSON.parse(sent["/api/v3/ai-reasons"] ?? "{}");
  while (asked().need?.title !== n.need) await new Promise(r => setTimeout(r, 20));
  const { reasons } = asked();
  assert.deepEqual([reasons.length, reasons[0].text, reasons.at(-1).text], [500, "Reason 4", "Reason 503"]);
});

test("the demo shows its invented team in Members, with who is looking at it", async () => {
  const { CREW } = await import("./screen-team.ts"),
    { O01MODE } = await import("./data.ts"),
    real = O01MODE.mode;
  Object.assign(O01MODE, { mode: "sample" });
  const shown = CREW.members(APP).map(m => [m.b.n, !!m.b.me]);
  Object.assign(O01MODE, { mode: real });
  assert.deepEqual(
    shown,
    APP.T.members.map(b => [b.n, !!b.me])
  );
});

test("an AI draft that arrives late touches neither typed words nor another need: it is offered", async () => {
  const { person } = await talking(),
    { ai, keepDraft, talkOf, writeDraft } = await import("./profile/talk.ts"),
    { APPSERVICE } = await import("./words.ts"),
    X = data(APP),
    asked = X.open,
    was = { live: APPSERVICE.live, fetch: globalThis.fetch };
  APPSERVICE.live = false;
  let answer: (r: Response) => void = () => {};
  globalThis.fetch = async (url, init) =>
    String(url).includes("ai/write-message")
      ? new Promise<Response>(r => {
          answer = r;
        })
      : was.fetch(url, init);
  const late = async (meanwhile: () => void) => {
    const done = writeDraft(APP, person);
    meanwhile();
    answer(Response.json({ text: "Words of the AI" }));
    await done;
  };

  await late(() => keepDraft(APP, person, "My own words"));
  assert.equal(talkOf(APP, person).draft, "My own words");
  assert.deepEqual([ai.st, ai.offer], ["offer", "Words of the AI"]);

  keepDraft(APP, person, "");
  await late(() => {
    X.open = X.needs[1];
    X.ui.open = 1;
  });
  assert.notEqual(talkOf(APP, person).draft, "Words of the AI", "the need opened meanwhile is left as it was");
  assert.equal(ai.st, "offer");
  X.open = asked;
  X.ui.open = 0;

  await late(() => {});
  assert.equal(talkOf(APP, person).draft, "Words of the AI", "nothing typed, the same need: it is written");
  Object.assign(APPSERVICE, { live: was.live });
  globalThis.fetch = was.fetch;
});

test("the step of a person in a need is one word everywhere, a skipped person too", async () => {
  const { person, n } = await talking(),
    { stepWord, ms } = await import("./people/members.ts"),
    { viewOf } = await import("./person/view/model.ts"),
    { O01NEEDPPL } = await import("./screen-need.ts"),
    X = data(APP),
    listed = () => stepWord(APP, person, ms(APP, person).find(m => X.needs[m.n] === n) ?? { n: 0, s: 0 }),
    said = () => viewOf(APP, person, X.needs.indexOf(n)).needs.find(x => x.need === n)?.step ?? "";

  assert.equal(listed(), said());
  O01NEEDPPL.set(person, -1);
  assert.deepEqual([listed(), said()], ["Skipped", "Skipped"]);
  O01NEEDPPL.set(person, 1);
});

test("a search of the CRM list finds the company, the need, the client and the place its lines show", async () => {
  const { person, n } = await talking(),
    { O01COPY } = await import("./copy.ts"),
    { remote } = await import("./people/copy.ts"),
    { mode } = await import("./people/members.ts"),
    real = O01COPY.people,
    was = { bo: person.bo, copy: mode.copy, positions: person.positions, location: person.location };
  Object.assign(person, {
    bo: { id: "candidate:9" },
    positions: [{ title: "Planner", company: "Zzyzx Works" }],
    location: "Quillingen"
  });
  APP.P.push({ ...APP.P[0], id: "forget-links" });
  APP.P.pop();
  mode.copy = true;
  /* the copy searches names, titles and skills only: it answers the words with nobody, and the ids with their line */
  O01COPY.people = async q => {
    const mine = !!q && !q.q && Array.isArray(q.ids) && q.ids.some(x => x === "candidate:9");
    return { available: true, total: mine ? 1 : 0, people: mine ? [{ id: "candidate:9", name: "Kaat Merel" }] : [] };
  };
  for (const q of ["zzyzx", n.need, n.client, "quillingen"]) {
    remote.ask({ q, f: [], sort: [], view: "all" });
    await new Promise(r => setTimeout(r, 30));
    assert.ok(
      remote.rows().some(r => r.id === "candidate:9"),
      q
    );
  }
  O01COPY.people = real;
  Object.assign(person, { bo: was.bo, positions: was.positions, location: was.location });
  mode.copy = was.copy;
});

test("a person's page opened by its address, with no People table made yet, still knows their place", async () => {
  const { person } = await talking(),
    { standing } = await import("./person/walk.ts"),
    { page } = await import("./people/members.ts"),
    was = page.T;
  page.T = null;
  const { ids, at } = standing(APP, person);
  assert.ok(ids.length && at >= 0, `place ${at} of ${ids.length}`);
  page.T = was;
});

test("ticking lines of the CRM brings nobody into the app, and the sample's needs hold no one who came from a line", async () => {
  await talking();
  const { Q, members, page } = await import("./people/members.ts"),
    { ticked, tickedHeld } = await import("./people/actions.ts"),
    { CP } = await import("./people/copy.ts"),
    X = data(APP),
    was = { real: X.real, T: page.T, n: APP.P.length },
    part = v => v,
    lines = [1, 2, 3].map(i => part({ id: `candidate:tick-${i}`, name: `Line ${i}`, kind: "candidate" }));
  for (const l of lines) CP.byId.set(l.id, l);
  Object.assign(page, { T: { state: { tick: new Set(lines.map(l => l.id)) } } });

  assert.deepEqual(tickedHeld(APP), [], "counting the ticks brings nobody in");
  assert.equal(APP.P.length, was.n);

  const joined = ticked(APP);
  assert.equal(joined.length, 3, "an action on them does");
  /* the sample places its people by their title; here the list holds those three alone */
  const others = APP.P.splice(0, was.n);
  X.real = false;
  Q.M = null;
  assert.deepEqual(
    [...members(APP).values()].map(places => places.length),
    [0, 0, 0],
    "no need of the sample holds them"
  );
  APP.P.splice(0, APP.P.length, ...others);
  for (const l of lines) CP.byId.delete(l.id);
  X.real = was.real;
  page.T = was.T;
  Q.M = null;
});
