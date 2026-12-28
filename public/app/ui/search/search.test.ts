/* The start of a search: how a Boolean is read.
   Run: node --test public/app/ui/search/search.test.ts */
import { test } from "node:test";
import assert from "node:assert/strict";
import { balanced, parseB } from "./lists.ts";
import { eitherSaid, groupsSaid } from "./sentence.ts";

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
