/* The start of a search: how a Boolean is read, and what is offered on the agency's own data. Invented data only.
   Run: node --test public/app/ui/search/search.test.ts */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { emptyPage } from "../../../../scripts/lib/load-tsx.ts";
import { O01COPY, O01COPYMAKE, start as startCopy } from "../copy.ts";
import { shared } from "../shared.ts";
import { start as startStore } from "../store.ts";
import { start as startWords } from "../words.ts";
import { balanced, parseB } from "./lists.ts";

emptyPage();
startWords();
startStore();
startCopy();
const { FieldOf } = await import("./field.tsx");
const { SayBox } = await import("./say.tsx");
const { runWords } = await import("../searches/crm.ts");
const { avKind } = await import("./state.ts");
const { eitherSaid, groupsSaid } = await import("./sentence.ts");
const { asSaid, readSentence } = await import("../searches/read-sentence.ts");
const { readOf } = await import("./sentence.ts");
const { M, SR } = await import("./state.ts");
const { TEXT_FILES, arrive, isText } = await import("./visit.ts");
/** what the page holds, as each test sets it: `crm.available` is a CRM read live, which only the oldest path has */
const X = {
  real: true,
  searches: [],
  needs: [],
  P: [],
  crm: { available: false, people: async () => ({ available: false, reason: "no CRM is connected" }), toPerson: l => l }
};
Object.assign(shared, { O01: () => X });
/* the few parts of the app that a test needs */
const part = v => v;
const K = part({ P: [], redraw() {} });

test("a Boolean is read as groups joined by AND, any of the words in a group, and what is left out", () => {
  assert.deepEqual(parseB('("data engineer" OR ETL) AND Python NOT "account manager"'), [
    { not: false, terms: ["data engineer", "ETL"] },
    { not: false, terms: ["Python"] },
    { not: true, terms: ["account manager"] }
  ]);
  assert.deepEqual(parseB(""), []);
  assert.equal(balanced('("a" OR b)'), true);
  assert.equal(balanced('("a OR b)'), false);
});

test('"and" asks for both words, "or" for either one, and a list is read by the word that ends it', () => {
  const read = (s: string, ...words: string[]) =>
    groupsSaid(
      s,
      words.map(t => ({ t, a: s.indexOf(t), b: s.indexOf(t) + t.length }))
    );
  assert.deepEqual(read("knows Python and SQL", "Python", "SQL"), [["Python"], ["SQL"]]);
  assert.deepEqual(read("knows Python or SQL", "Python", "SQL"), [["Python", "SQL"]]);
  assert.deepEqual(read("Python, Java or Scala", "Python", "Java", "Scala"), [["Python", "Java", "Scala"]]);
  assert.deepEqual(read("Kafka, Python, or Java and SQL", "Kafka", "Python", "Java", "SQL"), [
    ["Kafka", "Python", "Java"],
    ["SQL"]
  ]);
  assert.deepEqual(read("Python, SQL", "Python", "SQL"), [["Python"], ["SQL"]]);
  assert.deepEqual(read("a planner"), []);
});

test("languages: a text asks for them all, and for any one of them only where it puts or between two of them", () => {
  const either = (text: string) => eitherSaid(text, ["Dutch", "English", "French"]);
  assert.equal(either("planners who speak Dutch and English"), false);
  assert.equal(either("Dutch, English, French"), false);
  assert.equal(either("Fluent in dutch.\nFive years or more.\nEnglish is a plus"), false);
  assert.equal(either("planners who speak Dutch or English"), true);
  assert.equal(either("Dutch (fluent), English or French"), true);
});

const drawn = (what: Parameters<typeof renderToStaticMarkup>[0]) => {
  const page = document.createElement("div");
  page.innerHTML = renderToStaticMarkup(what);
  return page;
};
/** the field of a criterion with two suggestions, as "Select manually" draws it */
function suggestions(real: boolean) {
  X.real = real;
  const g = { id: "skills", l: "Skills", sec: "main", ic: "wrench", inc: [], exc: [], sug: ["Scrum", "Kanban"] };
  return [...drawn(createElement(FieldOf, { K, g, total: 0 })).querySelectorAll("[data-s-sug]")];
}

test("a suggestion says how many people it adds in the demo alone: with own data nobody counted them", () => {
  const own = suggestions(true);
  assert.deepEqual(
    own.map(b => [b.textContent, b.closest("[data-tip]")]),
    [
      ["Scrum", null],
      ["Kanban", null]
    ]
  );
  const demo = suggestions(false);
  assert.match(demo[0].textContent ?? "", /^Scrum\+\d+$/);
  assert.equal(demo[0].getAttribute("data-tip"), "People this adds");
});

test("Available now and Free soon are asked only of a CRM that is read live; a tick kept from before asks for everybody", () => {
  const kept = { now: true, soon: false };
  X.crm.available = false;
  assert.equal(avKind(part(X), kept), "candidates");
  X.crm.available = true;
  assert.equal(avKind(part(X), kept), "bench");
  X.crm.available = false;
});

test("a CRM that is copied is not asked who is free, which it does not say", () => {
  const offered = () => drawn(createElement(SayBox, { K, run: () => {} })).querySelectorAll("[data-s-av]").length;
  X.crm.available = true;
  assert.equal(offered(), 1);
  X.crm.available = false;
  assert.equal(offered(), 0);
});

test("the words of a search are looked for in the copy of the CRM, a page of 50 at a time", async () => {
  const asked: { url: string; body: object }[] = [];
  const answer = { available: true, total: 51, people: [{ id: "candidate:7", name: "Maelis Quarrington" }] };
  Object.assign(
    O01COPY,
    O01COPYMAKE({
      mode: "real",
      fetch: async (url, init) => {
        asked.push({ url, body: JSON.parse(String(init.body)) });
        return Response.json(answer);
      }
    })
  );
  const S = part({ src: "CRM", bkind: "bench", bq: "quay planner", crit: [], people: [] });
  await runWords(K, S);
  assert.deepEqual(asked, [
    { url: "/api/v3/copy/people", body: { q: "quay planner", kind: "candidate", limit: 50, offset: 0 } }
  ]);
  assert.deepEqual([S.people.length, S.btotal, S.state], [1, 51, "Done"]);
  await runWords(K, S, 2);
  assert.equal(part(asked[1].body).offset, 50);
});

test("a file button takes only what is read: a text file", () => {
  for (const file of ["say.tsx", "texts.tsx", "similar.tsx"]) {
    const source = readFileSync(new URL(`./${file}`, import.meta.url), "utf8");
    assert.deepEqual(source.match(/accept=\S+/g), ["accept={TEXT_FILES}"], file);
  }
  assert.equal(TEXT_FILES, ".txt,.md,.text");
  for (const name of TEXT_FILES.split(",").map(end => `need${end}`)) assert.ok(isText({ name, type: "" }), name);
});

test("a job title said of several people is asked as the title one person has", () => {
  const read = (s: string) => readSentence(part({ groups: [] }), s).find(c => c.id === "titles")?.inc;
  assert.deepEqual(read("Business analysts in Brussels, French and Dutch"), ["Business analyst"]);
  assert.deepEqual(read("Java developers with 5 years"), ["Java developer"]);
  assert.deepEqual(read("Heads of operations in Ghent"), ["Head of operations"]);
  assert.deepEqual(read("Head of partners in Ghent"), ["Head of partners"], "whom they lead is no job of theirs");
  assert.deepEqual(read("Data analyst in Brussels"), ["Data analyst"]);
  /* the last word names what they do or sell, not how many they are */
  for (const title of ["Head of sales", "Director of logistics", "VP Sales", "Chief of staff"])
    assert.deepEqual(read(`${title} in Ghent`), [title]);
});

test("a title is marked where the sentence says it, of one person or of several", () => {
  for (const [sentence, title, said] of [
    ["Heads of operations in Ghent", "Head of operations", "Heads of operations"],
    ["Business analysts in Brussels", "Business analyst", "Business analysts"],
    ["Data analyst in Brussels", "Data analyst", "Data analyst"],
    ["head of partners in Ghent", "Head of partners", "Head of partners"]
  ])
    assert.equal(asSaid(sentence, title), said);
});

test("with no AI, the box asks the people search for the title of one person", () => {
  const needs = part({ groups: [{ id: "titles", inc: [], exc: [] }] });
  assert.deepEqual(readOf(needs, "Business analysts in Brussels", null, "fail").fields.titles?.inc, [
    "Business analyst"
  ]);
});

test("a new search looks in every source, whatever the one before was set to", () => {
  /* kept by an earlier version of the page */
  Object.assign(SR(), { src: ["CRM"] });
  M.src = new Set(["CRM"]);
  M.q = "";
  arrive(K);
  assert.deepEqual([...M.src].sort(), ["CRM", "LinkedIn"]);
});
