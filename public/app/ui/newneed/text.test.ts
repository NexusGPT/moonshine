/* A new need with nothing but a people search: what its text gives the search with no AI, where it looks, and when it runs.
   Run: node --test public/app/ui/newneed/text.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";

const plain = { addEventListener() {}, body: { dataset: {} } };
for (const [name, value] of Object.entries({
  window: plain,
  document: plain,
  location: { search: "?nostore=1" },
  fetch: async () => Response.json({})
}))
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
const { localSearch } = await import("./text.ts"),
  { S } = await import("./state.ts"),
  { bodyOf } = await import("./counts.ts"),
  { fieldsOf, readSearchForm, valuesSaid } = await import("./search.ts");

const TEXT = `We are looking for a data engineer in Berlin.
Must have:
- Three years of experience in Python and SQL
Nice to have:
- German`;

test("the city, the languages and the skills of a text become the search, the name of the role first", () => {
  const s = localSearch(TEXT, "Data engineer");
  assert.deepEqual(
    [s?.location, s?.languages, s?.keywords].map(list => list?.map(x => x.from || x.concept)),
    [["Berlin"], ["German"], ["Data engineer", "Python", "SQL"]]
  );
});

test('a word after "in" that is no place, and a text with nothing to ask, give no place and no search', () => {
  assert.deepEqual(
    localSearch("Fluent in Python, based in Lisbon")?.location.map(p => p.from),
    ["Lisbon"]
  );
  assert.equal(localSearch("Nice to have: a sense of humour"), null);
});

test("a new need searches once, unless the person asks for more", () => {
  assert.deepEqual([S.first, S.rep], ["now", false]);
});

test("the people search is asked for a word of every group, not for any word of them all", () => {
  const s = localSearch("Python and SQL", "Data engineer");
  assert.ok(s);
  assert.deepEqual(bodyOf(fieldsOf(s), null, "").criteria.fields.key.groups, [["Data engineer"], ["python"], ["sql"]]);
});

test("a text that asks for Dutch and English asks the people search for both; Dutch or English, for either", () => {
  const asked = (text: string) => {
    const s = localSearch(text);
    return s && bodyOf(fieldsOf(s), null, "").criteria.fields.lang;
  };
  assert.deepEqual(asked("Fluent in Dutch and English"), {
    inc: ["Dutch", "English"],
    exc: [],
    range: null,
    when: "all"
  });
  assert.deepEqual(asked("Fluent in Dutch or English"), { inc: ["Dutch", "English"], exc: [], range: null });
});

const yearsAsked = (text: string) => {
  const s = localSearch(text, "Data engineer");
  return s && (bodyOf(fieldsOf(s), null, "").criteria.fields.years?.range ?? null);
};
test("the years a text asks for go to the people search, and nobody with fewer comes back", () => {
  for (const [text, range] of [
    ["You have at least 5 years of experience.", [5, null]],
    ["5+ years building data platforms", [5, null]],
    ["Five years or more in tenders.", [5, null]],
    ["Three years of experience in Python and SQL", [3, null]],
    ["3-5 years of experience in a similar role", [3, 5]],
    ["Up to 5 years of experience", [0, 5]],
    ["Minimum 5 ans d'expérience", [5, null]]
  ] as const)
    assert.deepEqual(yearsAsked(text), range, text);
});
test("years that are not asked of the person ask for nothing", () => {
  for (const text of [
    "A contract of 2 years, then a permanent one",
    "A project of 2 to 3 years",
    "With over 40 years of experience, our client leads its market",
    "Send 5 answers with your CV"
  ])
    assert.equal(yearsAsked(text), null, text);
  assert.deepEqual(
    yearsAsked(
      "Our client has 40 years of experience.\nA contract of at least 1 year.\nYou bring 5 years of experience."
    ),
    [5, null]
  );
});
test("an answer with no most asks for no most, and the form shows none", () => {
  assert.deepEqual(readSearchForm({ years: { min: 5, max: null, from: "at least 5 years" } }).years, {
    min: 5,
    max: 30,
    from: "at least 5 years"
  });
});
test("the search said in a line of words names its years: they leave people out", () => {
  const s = localSearch("Data engineer in Berlin, at least 5 years of experience");
  assert.deepEqual(s && valuesSaid(s), ["Berlin", "5 or more years"]);
});
