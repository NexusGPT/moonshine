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
  { fieldsOf } = await import("./search.ts");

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
