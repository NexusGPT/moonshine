/* The AI's verdicts on a person (public/app/ui/verdicts.ts). Invented data only. Run: node --test public/app/ui/verdicts.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { noAi } from "./not-connected.ts";
import { gradeOf } from "./need/facts.ts";
import { readAnew } from "./read-ahead.ts";
import { APPBOOT, startAddresses, start as startStore } from "./store.ts";
import {
  knownSaid,
  MUSTS,
  mustRank,
  nameOf,
  noScore,
  pointsOf,
  profileReader,
  saidOf,
  signature,
  verdictOf,
  verdictsFrom
} from "./verdicts.ts";

const CRIT = [
  { id: "n1", name: "Fluent English", must: true },
  { id: "n2", name: "Pipelines", def: "Has built data pipelines" }
];
const NEED = { key: "Invented need|Invented client", title: "Invented need" };
const answer = (...status: string[]) => ({
  scores: status.map(s => ({ status: s, evidence: [`line ${s}`] }))
});
const person = (id = "p1"): import("./verdicts.ts").Person => ({
  id,
  name: "Invented Person",
  email: "p@example.test",
  headline: "Planner",
  languages: [{ name: "French" }]
});

test("a person is read once, with no name or address sent, and the verdicts come back by criterion", async () => {
  const sent: import("./verdicts.ts").Ask[] = [];
  let reads = 0;
  const read = profileReader({
    ask: async body => {
      sent.push(body);
      return answer("not met", "likely");
    },
    read: () => reads++
  });
  const p = person();
  assert.equal(verdictOf(p, NEED.key, CRIT, "n1"), null, "not read yet");
  await read([p], NEED, CRIT);
  await read([p], NEED, CRIT);
  assert.deepEqual(sent, [
    {
      person: { headline: "Planner", languages: [{ name: "French" }] },
      needTitle: "Invented need",
      criteria: [
        { name: "Fluent English", type: "hard" },
        { name: "Pipelines: Has built data pipelines", type: "soft" }
      ]
    }
  ]);
  assert.equal(reads, 1);
  assert.deepEqual(verdictOf(p, NEED.key, CRIT, "n1"), { status: "not_met", ev: "line not met" });
  assert.equal(verdictOf(p, NEED.key, CRIT, "n2")?.status, "probable");
});

test("a person held twice, by the need and by a search, is asked about once and both get the reading", async () => {
  let asked = 0;
  const reads: string[] = [];
  let answerNow = (_: import("./verdicts.ts").Answer) => {};
  const read = profileReader({
    ask: () => {
      asked++;
      return new Promise(done => {
        answerNow = done;
      });
    },
    read: (p: import("./verdicts.ts").Person) => reads.push(String(p.name))
  });
  const [need, search, later] = ["need", "search", "later"].map(name => ({ ...person(), name }));
  const first = read([need], NEED, CRIT),
    second = read([search], NEED, CRIT);
  answerNow(answer("met", "likely"));
  await Promise.all([first, second]);
  await read([later], NEED, CRIT);
  assert.equal(asked, 1);
  assert.deepEqual(reads, ["need", "search", "later"]);
  for (const p of [need, search, later])
    assert.equal(verdictOf(p, NEED.key, CRIT, "n1")?.status, "met", String(p.name));
});

test("a changed criterion or profile makes the reading old; a weight does not", () => {
  const p = person(),
    sig = signature(p, CRIT);
  assert.notEqual(signature(p, [{ ...CRIT[0], name: "Fluent Dutch" }, CRIT[1]]), sig);
  assert.notEqual(signature({ ...p, headline: "Data engineer" }, CRIT), sig);
  assert.equal(signature({ ...p, email: "other@example.test" }, CRIT), sig);
  assert.equal(
    signature(
      p,
      CRIT.map(c => ({ ...c, weight: 50 }))
    ),
    sig
  );
});

test("a sample answer, a missing verdict and an unknown word are no reading", () => {
  assert.equal(verdictsFrom({ ...answer("met", "met"), sample: true }, CRIT), null);
  assert.equal(verdictsFrom(answer("met"), CRIT), null);
  assert.equal(verdictsFrom(answer("met", "maybe"), CRIT), null);
  assert.equal(verdictsFrom(null, CRIT), null);
});

test("at most four people are read at once, and one failure leaves the others read", async () => {
  let now = 0,
    most = 0;
  const people = Array.from({ length: 10 }, (_, i) => person(`p${i}`));
  people[3].headline = "Unlucky";
  const read = profileReader({
    ask: async body => {
      most = Math.max(most, ++now);
      await new Promise(r => setTimeout(r, 2));
      now--;
      if (body.person.headline === "Unlucky") throw new Error("no answer");
      return answer("met", "met");
    },
    read: () => {}
  });
  await read(people, NEED, CRIT);
  assert.equal(most, 4);
  assert.deepEqual(
    people.filter(p => !verdictOf(p, NEED.key, CRIT, "n1")).map(p => p.id),
    ["p3"]
  );
});

test("a reading that failed is asked for again a minute later, not at each drawing of the page", async () => {
  for (const fails of [() => Promise.reject(new Error("no answer")), async () => null]) {
    let at = 0,
      asked = 0;
    const read = profileReader({
      ask: async () => (++asked === 1 ? fails() : answer("met", "met")),
      read: () => {},
      now: () => new Date(at)
    });
    const need = person(),
      search = person();
    await read([need, search], NEED, CRIT);
    at = 59_000;
    await read([need], NEED, CRIT);
    assert.equal(asked, 1);
    at = 60_000;
    await read([need], NEED, CRIT);
    assert.equal(asked, 2);
    for (const p of [need, search]) assert.equal(verdictOf(p, NEED.key, CRIT, "n1")?.status, "met");
  }
});

test("the must-haves order people: all met, one only likely, one the profile does not state, one failed", () => {
  assert.equal(mustRank([]), 0);
  assert.equal(mustRank([undefined]), 0, "not read yet: nothing to say");
  assert.equal(mustRank(["met", "met"]), MUSTS.met);
  assert.equal(mustRank(["met", "probable"]), MUSTS.likely);
  assert.equal(mustRank(["probable", "not_stated"]), MUSTS.open);
  assert.equal(mustRank(["not_stated", "not_met"]), MUSTS.failed);
  assert.deepEqual([MUSTS.met, MUSTS.likely, MUSTS.open, MUSTS.failed], [0, 1, 2, 3]);
});

/** The place of a score as a screen draws it. */
function placeOf(html: string) {
  const el = new JSDOM(`<!doctype html><body>${html}</body>`).window.document.querySelector("[data-noscore]");
  assert.ok(el);
  return el;
}

test("a score that nothing is coming for is an empty dashed ring, named once and with no reason of its own", () => {
  const ring = placeOf(noScore(30, ""));
  assert.equal(ring.textContent, "");
  assert.deepEqual([ring.getAttribute("role"), ring.getAttribute("aria-label")], ["img", "No score"]);
  assert.equal(ring.hasAttribute("data-tip"), false, "the line at the head of the list says why");
  assert.match(ring.getAttribute("style") ?? "", /width:30px;height:30px.*dashed/);
});

test("a score that is on its way, or that waits for the criteria, keeps its dash and its reason", () => {
  assert.equal(placeOf(noScore(30, "The AI is reading")).getAttribute("data-tip"), "The AI is reading");
  assert.equal(placeOf(noScore()).textContent, "–");
  assert.match(placeOf(noScore()).getAttribute("data-tip") ?? "", /when the assessment criteria .* are confirmed/);
});

test("under a criterion: nothing when nobody reads it, else what was read or that it is still to be read", () => {
  assert.equal(saidOf({ status: "not_stated", pending: true, ev: "" }), "");
  assert.equal(saidOf({ status: "not_stated", pending: true, ev: "Not read yet: the AI reads it." }), "Not read yet");
  assert.equal(saidOf({ status: "probable", ev: "" }), "Likely");
});

test("a score says how many criteria the profile answers, unless it answers them all or nobody read it", () => {
  const read = (...of: import("./verdicts.ts").Status[]) => of.map(status => ({ status }));
  assert.equal(knownSaid(read("met", "not_stated", "probable", "not_met", "not_stated")), "3 of 5");
  assert.equal(knownSaid(read("not_stated", "not_stated")), "0 of 2", "30 of 100 for somebody nothing is known of");
  assert.equal(knownSaid(read("met", "not_met")), "");
  assert.equal(knownSaid([{ status: "not_stated", pending: true }]), "");
  assert.equal(knownSaid([]), "");
});

test("three people that nobody has read keep their order, and nobody is dropped", () => {
  const people = [person("p1"), person("p2"), person("p3")];
  const rank = (p: (typeof people)[number]) =>
    mustRank(CRIT.filter(c => c.must).map(c => verdictOf(p, NEED.key, CRIT, c.id)?.status));
  const order = () => [...people].sort((a, b) => rank(a) - rank(b)).map(p => p.id);
  assert.deepEqual(order(), ["p1", "p2", "p3"]);
  people[0].verdicts = {
    [NEED.key]: { sig: signature(people[0], CRIT), at: "2026-12-24T09:00:00.000Z", of: { n1: { status: "not_met" } } }
  };
  assert.deepEqual(order(), ["p2", "p3", "p1"], "a reading moves a person, and leaves them in the list");
});

test("whether an AI reads people is asked at each use: one connected over the screen counts at once", async () => {
  const says = (state: string, sample = false) => ({
    "ai-steps": { name: "invented", label: "Invented", state, sample }
  });
  const put = (name: string, value: unknown) =>
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  const { window } = new JSDOM("<!doctype html><body></body>", { url: "http://localhost/" });
  for (const [name, value] of Object.entries({ window, document: window.document, location: { search: "" } }))
    put(name, value);
  const part = { status: 200, body: {} };
  const app = { connectors: says("none"), skipped: [], admin: true };
  put("fetch", async () => Response.json({ status: 200, docs: {}, at: {}, crm: part, signin: part, app }));
  const [START] = startAddresses();
  await readAnew(START);
  startStore();
  assert.equal(noAi(), true, "none is connected");
  assert.ok(APPBOOT?.app);
  const now = (connectors: object) => Object.assign(APPBOOT?.app ?? {}, { connectors });
  now(says("waiting"));
  assert.equal(noAi(), true, "it waits for its key");
  now(says("ready"));
  assert.equal(noAi(), false, "connected, with no reload");
  now(says("ready", true));
  assert.equal(noAi(), true, "a sample reads nobody");
  now({});
  assert.equal(noAi(), false, "not known: nothing is said of it");
});

test("a criterion typed as a sentence keeps its words in its name, and one cut short says so", () => {
  assert.equal(nameOf("has worked with Spark in production"), "Has worked with Spark in production");
  assert.equal(nameOf("Knows Node.js. Any version will do"), "Knows Node.js");
  assert.equal(
    nameOf("Has led a team of at least ten people through the move of a payroll from one country to another"),
    "Has led a team of at least ten people through the move of a…"
  );
  assert.equal(nameOf(" "), "New criterion");
});

test("a scored criterion the profile does not speak of has no value: it is not a 0", () => {
  assert.equal(gradeOf({ status: "not_stated", v: 0 }), null);
  assert.equal(gradeOf({ status: "not_met", v: 0 }), 0);
  assert.equal(gradeOf({ status: "met", v: 10 }), 10);
});

/* ---- written levels ---- */

const LEVELS = [
  { s: 10, t: "Built several" },
  { s: 1, t: "None" }
];

test("a reading with no level counts as it always did: a need without levels keeps every score", () => {
  assert.deepEqual(
    (["met", "probable", "not_stated", "not_met"] as const).map(status => pointsOf({ status })),
    [10, 7, null, 0]
  );
});

test("a written level counts only when the criterion has a verdict supported by evidence", () => {
  assert.equal(pointsOf({ status: "met", level: 4 }), 4);
  assert.equal(pointsOf({ status: "not_stated", level: 7 }), null);
  assert.equal(verdictsFrom({ scores: [{ status: "not stated", level: 7 }] }, [CRIT[1]])?.n2.level, undefined);
});

test("the level of an answer is kept, one outside 1 to 10 is not", () => {
  const of = verdictsFrom(
    {
      scores: [
        { status: "met", evidence: ["a"], level: 7 },
        { status: "met", evidence: ["b"], level: 40 }
      ]
    },
    CRIT
  );
  assert.equal(of?.n1.level, 7);
  assert.equal(of?.n2.level, undefined);
});

test("levels change the signature only where there are some", () => {
  const p = person(),
    plain = signature(p, CRIT);
  assert.equal(signature(p, [CRIT[0], { ...CRIT[1], levels: [] }]), plain);
  const written = signature(p, [CRIT[0], { ...CRIT[1], levels: LEVELS }]);
  assert.notEqual(written, plain);
  assert.notEqual(signature(p, [CRIT[0], { ...CRIT[1], levels: [{ s: 10, t: "Built one" }, LEVELS[1]] }]), written);
});

test("the levels of a scored criterion are sent; a must and a criterion without one send what they sent before", async () => {
  const bodies: unknown[] = [];
  const read = profileReader({
    ask: async body => {
      bodies.push(body.criteria);
      return null;
    },
    read: () => {}
  });
  await read([person()], NEED, [
    { ...CRIT[0], levels: LEVELS },
    { ...CRIT[1], levels: [...LEVELS, { s: 5, t: " " }] }
  ]);
  assert.deepEqual(bodies[0], [
    { name: "Fluent English", type: "hard" },
    { name: "Pipelines: Has built data pipelines", type: "soft", levels: LEVELS }
  ]);
});

test("a scale with one level written is not sent: the server takes two or more", async () => {
  const bodies: unknown[] = [];
  const read = profileReader({
    ask: async body => {
      bodies.push(body.criteria);
      return null;
    },
    read: () => {}
  });
  const half = [LEVELS[0], { s: 1, t: "" }];
  await read([person("p2")], NEED, [{ ...CRIT[1], levels: half }]);
  assert.deepEqual(bodies[0], [{ name: "Pipelines: Has built data pipelines", type: "soft" }]);
  assert.equal(signature(person(), [{ ...CRIT[1], levels: half }]), signature(person(), [CRIT[1]]));
});

test("when the levels were not all read, the reading says so; a need without levels has nothing to say", async () => {
  const seen: unknown[] = [];
  const run = async (id: string, levelRead?: { outcome: string }) => {
    const p = person(id);
    const read = profileReader({
      ask: async () => ({ ...answer("met", "met"), levelRead }),
      read: (q: import("./verdicts.ts").Person) => {
        const kept: import("./verdicts.ts").Reading | undefined = q.verdicts?.[NEED.key];
        seen.push(kept?.levelsMissed);
      }
    });
    await read([p], NEED, CRIT);
  };
  await run("p3", { outcome: "late" });
  await run("p4", { outcome: "ok" });
  await run("p5");
  assert.deepEqual(seen, ["late", undefined, undefined]);
});
