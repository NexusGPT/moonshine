/* The start of a search: how a Boolean is read.
   Run: node --test public/app/ui/search/search.test.ts */
import { test } from "node:test";
import assert from "node:assert/strict";
import { balanced, parseB } from "./lists.ts";
import { groupsSaid } from "./sentence.ts";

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
