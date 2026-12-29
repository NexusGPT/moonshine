// node --test ai-need-search.test.ts : the pure checks of _ai-need-search.ts (the search of read-need). Invented texts only.
import test from "node:test";
import assert from "node:assert/strict";
import { loose, sameWords } from "../../../../src/quotes.ts";
import { mapNeedSearch, shapeFault, KEYWORD_MAX_WORDS } from "./_ai-need-search.ts";

const LISTS = {
  languages: ["English", "Dutch", "French"],
  levels: [
    "Elementary proficiency",
    "Limited working proficiency",
    "Professional working proficiency",
    "Full professional proficiency",
    "Native or bilingual proficiency"
  ]
};
const TEXT = "Ingénieur  data à Namur.\nAu moins 4 ans sur Databricks. Néerlandais courant.";
const base = {
  plan: "x",
  noSearch: false,
  location: [],
  languages: [],
  keywords: [],
  pastCompanies: [],
  currentCompanies: [],
  schools: [],
  fieldsOfStudy: [],
  years: null,
  notes: []
};

/** A value as the AI's answer arrives: JSON, whatever its shape. */
const wire = (o: unknown) => JSON.parse(JSON.stringify(o));

test("the word limit of a keyword term is 3", () => assert.equal(KEYWORD_MAX_WORDS, 3));

test("a from is compared without case and without runs of spaces, never without accents", () => {
  assert.equal(loose("  INGÉNIEUR   Data\nà  namur "), "ingénieur data à namur");
  const m = mapNeedSearch(
    {
      ...base,
      location: [
        { value: "Namur", from: "INGÉNIEUR DATA à namur" },
        { value: "Namur", from: "Ingenieur data a Namur" }
      ]
    },
    TEXT,
    LISTS
  );
  assert.ok(m.search);
  assert.deepEqual(m.search.location, [{ value: "Namur", from: "INGÉNIEUR DATA à namur" }]);
  assert.equal(m.dropped.from, 1);
});

test("two quotes speak of the same words when one holds the other as whole words, or when they overlap in the text", () => {
  const text = "They must already have worked with  Public tenders, all we buy goes through them. SQL is a plus.";
  for (const [a, b, same] of [
    ["They must already have worked with public tenders", "public tenders, all we buy goes through them", true],
    ["They must already have worked with public tenders", "all we buy goes through them", false],
    ["through them", "SQL is a plus", false],
    ["They must have worked on  Regulatory reporting.", "worked on regulatory reporting", true],
    ["SQL", "It would be great if they know SQL", true],
    ["R", "regulatory reporting", false],
    ["Python and R", "R", true],
    ["C++", "C++ and Rust", true],
    ["C", "C++ and Rust", false],
    ["d’expérience, 3–5 ans", "3-5 ans", true],
    ["l'assurance", "secteur de l’assurance", true],
    ["", "SQL", false]
  ] as const)
    assert.equal(sameWords(a, b, text), same, `${a} | ${b}`);
});

test("the declared form: a wrong top level is a fault and no search", () => {
  assert.equal(shapeFault(null), "the answer is not an object");
  assert.equal(shapeFault({ ...base, noSearch: "no" }), "noSearch is not true or false");
  assert.equal(shapeFault({ ...base, notes: null }), "notes is not a list");
  assert.equal(shapeFault({ ...base, years: 4 }), "years is neither an object nor null");
  assert.equal(mapNeedSearch(wire({ ...base, schools: {} }), TEXT, LISTS).search, null);
});

test("years: kept as stated; a range upside down, two nulls or a broken number gives null", () => {
  const y = (years: { min: number | null; max: number | null; from: string }) => {
    const m = mapNeedSearch({ ...base, years }, TEXT, LISTS);
    assert.ok(m.search);
    return m.search.years;
  };
  assert.deepEqual(y({ min: 4, max: null, from: "Au moins 4 ans" }), { min: 4, max: null, from: "Au moins 4 ans" });
  assert.equal(y({ min: 6, max: 4, from: "Au moins 4 ans" }), null);
  assert.equal(y({ min: null, max: null, from: "Au moins 4 ans" }), null);
  assert.equal(y({ min: 4.5, max: null, from: "Au moins 4 ans" }), null);
});

test("keyword terms: spaces made single, doubles removed, a missing language list stays an empty list", () => {
  const m = mapNeedSearch(
    wire({
      ...base,
      keywords: [
        { concept: "Databricks", fr: ["Databricks", " Databricks "], nl: ["Azure  Databricks"], from: "Databricks" }
      ]
    }),
    TEXT,
    LISTS
  );
  assert.ok(m.search);
  assert.deepEqual(m.search.keywords, [
    { concept: "Databricks", fr: ["Databricks"], nl: ["Azure Databricks"], en: [], from: "Databricks" }
  ]);
});
