/* The people the agency already knows join a need, on the page as a whole. Invented data only.
   Run: node --test public/app/ui/known.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Need } from "../../../src/screen-types.ts";
import { openPage } from "./tests/open-page.ts";

const { answers, sent } = await openPage({
  "x.needs": {
    v: "1.2",
    d: [{ need: "Buyer", client: "No client", state: "running", own: [], closes: "", started: true }]
  },
  "x.searches": {
    v: "1.2",
    d: [
      {
        name: "Buyers",
        need: 0,
        src: "LinkedIn and CRM",
        ask: { fields: { key: { inc: ["buyer"], groups: [["buyer"]] } } }
      }
    ]
  }
});
const { APP } = await import("../_kit/app.ts"),
  { data } = await import("./people/members.ts");

test("a need takes the best of the people the agency knows, a few at a time, each with where they come from and nobody twice", async () => {
  const { addKnown, foundIds, knownOf } = await import("./known.ts"),
    { O01NEEDPPL } = await import("./screen-need.ts"),
    { fitIn, sourceIn } = await import("./need-people.ts"),
    { keepOnce } = await import("./searches/need-add.ts"),
    { pdlPerson } = await import("./searches/person.ts"),
    X = data(APP),
    n = X.needs[0],
    found = (i: number) => ({
      from: "found",
      person: {
        id: `inv-${i}`,
        name: `Invented ${i}`,
        title: "Buyer",
        linkedin: `https://www.linkedin.com/in/invented-${i}`
      },
      by: i ? "Noor" : null,
      on: "2026-12-12T09:00:00.000Z"
    }),
    inCrm = {
      from: "crm",
      id: "candidate:7",
      name: "Ines Invented",
      positions: [{ title: "Buyer", company: "Orvanne", from: null, to: null }]
    };
  const people = () => O01NEEDPPL.of(n).people;
  answers["/api/v3/known-people"] = {
    total: 140,
    people: [found(0), inCrm, ...Array.from({ length: 28 }, (_, i) => found(i + 1))],
    ruledOut: [{ who: { ...found(99) }, why: "works at a company the agency does not recruit from" }]
  };
  answers["/api/v3/copy/people"] = {
    available: true,
    total: 1,
    people: [
      {
        id: "candidate:7",
        kind: "candidate",
        name: "Ines Invented",
        title: "Buyer",
        linkedin: "https://be.linkedin.com/in/Ines-Invented/"
      }
    ]
  };
  /* the page holds one of them already, with what the people search said of them for another need */
  const held = await keepOnce(
    APP,
    X,
    pdlPerson({ ...found(2).person, fit: { score: 92, reason: "for another need" } }, 2),
    {}
  );
  assert.equal(held?.fit?.score, 92);
  await addKnown(APP, X, n);
  const two = people().find(p => p.name === "Invented 2");
  assert.ok(two);
  assert.equal(fitIn(n, two), undefined, "a score of another need is not this one's");
  assert.deepEqual(JSON.parse(sent["/api/v3/known-people"]), {
    criteria: X.searches[0].ask,
    needId: n.uid,
    crm: true
  });
  assert.deepEqual(knownOf(n), { here: 25, total: 140, next: 5, ruledOut: 1, crm: true });
  assert.equal(people().length, 25);
  const from = (name: string) => {
    const p = people().find(q => q.name === name);
    assert.ok(p, name);
    return sourceIn(n, p, X.searches)?.name;
  };
  assert.equal(from("Invented 0"), "Found earlier, 12 December");
  assert.equal(from("Invented 1"), "Found by Noor, 12 December");
  const ines = people().find(p => p.bo?.id === "candidate:7");
  assert.equal(ines?.positions[0].company, "Orvanne");
  n.added?.push({
    who: "id:pdl-inv-28",
    id: "pdl-inv-28",
    mode: "real",
    status: "Found",
    s: 0,
    search: "Buyers",
    at: "",
    by: null
  });
  assert.deepEqual(
    knownOf(n),
    { here: 25, total: 139, next: 4, ruledOut: 1, crm: true },
    "one whom a search of the need found is not one it was given"
  );
  n.added?.pop();
  const ids = foundIds(n);
  assert.equal(ids.length, 30, "nobody found before is paid for again, in the need or not");
  assert.ok(ids.includes("inv-99"), "nor whom the rules keep out");
  await addKnown(APP, X, n);
  assert.equal(people().length, 25, "a search that runs again adds nobody over the first 25");
  await addKnown(APP, X, n, 50);
  assert.equal(people().length, 30);
  assert.deepEqual(knownOf(n), { here: 30, total: 140, next: 0, ruledOut: 1, crm: true });

  /* an earlier search of the need runs again: its own words are asked, not those of the newest */
  const later = { ...X.searches[0], name: "Later", ask: { titles: ["Planner"] } };
  X.searches.push(later);
  await addKnown(APP, X, n, 50, X.searches[0]);
  assert.deepEqual(JSON.parse(sent["/api/v3/known-people"]).criteria, X.searches[0].ask);
  X.searches.pop();
});

test("somebody the rules keep out joins when a person says so, and whoever was taken out of a need stays out", async () => {
  const { addKnown, addAnyway, knownOf, keptOut } = await import("./known.ts"),
    X = data(APP),
    n = X.needs[0],
    [out] = keptOut(n);
  /* found by a search too, and on this page already as the person of the CRM */
  const both = {
    ...{ from: "found", by: null, on: null, crmId: "candidate:7" },
    person: { id: "inv-both", name: "Ines Invented", linkedin: "https://www.linkedin.com/in/ines-invented" }
  };
  const own = { ...n, uid: "need-of-both", added: [], gone: [], i: X.needs.length };
  X.needs.push(own);
  X.searches.push({ ...X.searches[0], need: own.i });
  const before = answers["/api/v3/known-people"];
  answers["/api/v3/known-people"] = { total: 1, people: [both], ruledOut: [] };
  await addKnown(APP, X, own);
  assert.deepEqual(
    knownOf(own),
    { here: 1, total: 1, next: 0, ruledOut: 0, crm: true },
    "they joined, and wait no more"
  );
  X.needs.pop();
  X.searches.pop();
  answers["/api/v3/known-people"] = before;
  assert.equal(out.why, "works at a company the agency does not recruit from");
  await addAnyway(APP, X, n, out.who);
  assert.deepEqual(keptOut(n), []);
  assert.ok(n.added?.some(a => typeof a === "object" && a?.id === "pdl-inv-99"));
  n.gone = ["id:pdl-inv-1"];
  await addKnown(APP, X, n, 50);
  assert.equal(knownOf(n)?.next, 0);
  assert.equal(knownOf(n)?.here, 29);
  answers["/api/v3/known-people"] = { error: { message: "no" } };
});

test("somebody of the CRM whom the search finds too is one person: the fuller profile takes their place, unless a recruiter put them there, moved them on or took them out", async () => {
  const { addKnown, knownOf } = await import("./known.ts"),
    { addPeople, keepOnce } = await import("./searches/need-add.ts"),
    { pdlPerson } = await import("./searches/person.ts"),
    { O01NEEDPPL } = await import("./screen-need.ts"),
    { addNote } = await import("./person-notes.ts"),
    { AppStore } = await import("./store.ts"),
    X = data(APP),
    n: Need = { ...X.needs[0], uid: "need-of-twins", added: [], gone: [], i: X.needs.length },
    crm = (id: string, name: string, linkedin: string | null = null) => ({
      line: { id: `candidate:${id}`, kind: "candidate", name, title: "Buyer", linkedin },
      known: {
        from: "crm",
        id: `candidate:${id}`,
        name,
        positions: [{ title: "Buyer", company: "Orvanne", from: null, to: null }]
      }
    }),
    people = [
      crm("look", "Lena Invented-Look"),
      crm("address", "Ada Invented", "https://be.linkedin.com/in/Ada-Invented/"),
      crm("moved", "Moira Invented-Moved"),
      crm("other", "Oona Invented-Other"),
      crm("removed", "Rhea Invented-Removed"),
      crm("namesake", "Nils Invented-Same", "https://www.linkedin.com/in/nils-of-the-crm"),
      crm("noted", "Nora Invented-Noted"),
      crm("written", "Wim Invented-Written")
    ],
    /* a recruiter put this one into the need from the People page, which keeps an entry of another form */
    byHand = crm("hand", "Hanne Invented-Hand", "https://www.linkedin.com/in/hanne-invented");
  X.needs.push(n);
  X.searches.push({ ...X.searches[0], need: n.i });
  answers["/api/v3/known-people"] = { total: 8, people: people.map(p => p.known), ruledOut: [] };
  answers["/api/v3/copy/people"] = { available: true, total: 8, people: people.map(p => p.line) };
  await addKnown(APP, X, n);
  const there = () =>
    O01NEEDPPL.of(n)
      .people.map(p => p.id)
      .sort();
  assert.equal(there().length, 8);
  const hand = X.crm.toPerson({ ...byHand.line, kind: "candidate" });
  APP.P.push(hand);
  n.added = [...(n.added ?? []), { id: String(hand.id), s: 0 }];
  n.gone = ["bo:candidate:removed"];
  const moved = O01NEEDPPL.of(n).people.find(p => p.bo?.id === "candidate:moved");
  assert.ok(moved);
  addPeople(APP, n, [moved], { s: 1 });
  const noted = O01NEEDPPL.of(n).people.find(p => p.bo?.id === "candidate:noted");
  assert.ok(noted);
  addNote(APP, noted, true, "Asked to be called in January");
  Object.assign(AppStore.get("x.sequences", {}), {
    list: [{ id: "seq-twins", name: "Buyers", state: "running", steps: [], people: 1 }],
    enrolled: { "seq-twins": ["candidate:written"] }
  });
  const found = (id: string, name: string, company: string, handle: string) =>
    pdlPerson(
      {
        id,
        name,
        title: "Buyer",
        company,
        linkedin: `https://www.linkedin.com/in/${handle}`,
        experience: [{ title: "Buyer", company, current: true }]
      },
      0
    );
  const come = await Promise.all(
    [
      found("t-look", "Lena Invented-Look", "Orvanne SA", "lena-invented"),
      found("t-address", "A. Invented", "Elsewhere", "ada-invented"),
      found("t-moved", "Moira Invented-Moved", "Orvanne", "moira-invented"),
      found("t-other", "Oona Invented-Other", "Quenlis", "oona-invented"),
      found("t-removed", "Rhea Invented-Removed", "Orvanne", "rhea-invented"),
      found("t-hand", "Hanne Invented-Hand", "Quenlis", "hanne-invented"),
      found("t-namesake", "Nils Invented-Same", "Orvanne", "nils-somebody-else"),
      found("t-noted", "Nora Invented-Noted", "Orvanne", "nora-invented"),
      found("t-written", "Wim Invented-Written", "Orvanne", "wim-invented")
    ].map(p => keepOnce(APP, X, p, {}))
  );
  addPeople(
    APP,
    n,
    come.filter(p => p !== null),
    { s: 0, search: "Buyers", run: "run-twins", sx: 0 }
  );
  assert.deepEqual(there(), [
    "candidate:hand",
    "candidate:moved",
    "candidate:namesake",
    "candidate:noted",
    "candidate:other",
    "candidate:written",
    "pdl-t-address",
    "pdl-t-look",
    "pdl-t-namesake",
    "pdl-t-other"
  ]);
  assert.deepEqual(
    knownOf(n),
    { here: 7, total: 7, next: 0, ruledOut: 0, crm: true },
    "nobody waits to be added again"
  );
  /* a recruiter who adds somebody by hand, after taking their record of the CRM out, is obeyed */
  const back = come.filter(p => p?.id === "pdl-t-removed").filter(p => p !== null);
  assert.equal(addPeople(APP, n, back, { s: 1 }).added, 1);
  assert.ok(there().includes("pdl-t-removed"));
  X.needs.pop();
  X.searches.pop();
});

test("somebody of a file whom the need holds is not given again as the person of the CRM they are", async () => {
  const { addKnown, knownOf } = await import("./known.ts"),
    X = data(APP),
    file = "candidate:file-0a1b2c3d-2",
    n: Need = {
      ...X.needs[0],
      uid: "need-of-a-file",
      added: [{ who: `bo:${file}`, s: 0 }],
      gone: [],
      i: X.needs.length
    },
    line = { id: "candidate:saved", kind: "candidate", name: "Filippa Invented", title: "Buyer" };
  X.needs.push(n);
  X.searches.push({ ...X.searches[0], need: n.i });
  APP.P.push(X.crm.toPerson({ ...line, id: file }));
  answers["/api/v3/copy/doubles/check"] = { available: true, results: [{ ref: file, links: [{ id: line.id }] }] };
  answers["/api/v3/known-people"] = {
    total: 1,
    people: [{ from: "crm", id: line.id, name: line.name, positions: [] }],
    ruledOut: []
  };
  answers["/api/v3/copy/people"] = { available: true, total: 1, people: [line] };
  await addKnown(APP, X, n);
  assert.equal(n.added?.length, 1);
  assert.equal(knownOf(n)?.next, 0);
  X.needs.pop();
  X.searches.pop();
});

test("a page left before its first search answered asks for the same: as many people at the most, and none of those the agency knows", async () => {
  const { resumeFirstRun } = await import("./newneed/run.ts"),
    X = data(APP),
    n: Need = { ...X.needs[0], uid: "need-left", added: [], gone: [], i: X.needs.length };
  X.needs.push(n);
  const criteria = { titles: ["buyer"], locations: [] };
  X.searches.push({ ...X.searches[0], need: n.i, runKey: "nn-left", runCrit: criteria, max: 40 });
  answers["/api/v3/known-people"] = {
    total: 1,
    people: [{ from: "found", person: { id: "inv-known", name: "Kit Invented", title: "Buyer" }, by: null, on: null }],
    ruledOut: []
  };
  answers["/api/v3/people-search/run"] = { runId: "run-left", status: "done", people: [] };
  await resumeFirstRun(APP, n);
  const body = JSON.parse(sent["/api/v3/people-search/run"]);
  assert.deepEqual([body.key, body.max, body.criteria], ["nn-left", 40, criteria]);
  assert.ok(body.exclude.includes("inv-known"));
  X.needs.pop();
  X.searches.pop();
});

test("what the people search said of somebody for one need is not kept with the next need they join", async () => {
  const { O01NEEDADD } = await import("./screen-searches.ts"),
    { fitIn } = await import("./need-people.ts"),
    { keepOnce } = await import("./searches/need-add.ts"),
    { pdlPerson } = await import("./searches/person.ts"),
    X = data(APP),
    need = (): Need => ({ ...structuredClone({ ...X.needs[0], added: [], gone: [] }) }),
    [first, second, third] = [need(), need(), need()],
    line = (score: number | null) =>
      pdlPerson({ id: "inv-77", name: "Invented 77", ...(score == null ? {} : { fit: { score, reason: "x" } }) }, 77),
    kept = async (score: number | null) => {
      const p = await keepOnce(APP, X, line(score), {});
      assert.ok(p);
      return p;
    };
  const p = await kept(91);
  O01NEEDADD(first, [p]);
  assert.equal(fitIn(first, p)?.score, 91);
  O01NEEDADD(second, [p]);
  assert.equal(fitIn(second, p), undefined, "added by hand, or by a search that gives no score");
  await kept(64);
  O01NEEDADD(third, [await kept(null)]);
  assert.equal(fitIn(third, p), undefined, "the last search that found them said nothing");
});
