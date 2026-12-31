/* What a reading of the client's text gives a new need: the terms of the mission, each line on its mark, and the questions for the call.
   Invented texts.
   Run: node --test public/app/ui/newneed/terms.test.ts */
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
const { S, putText, quietly } = await import("./state.ts"),
  { takeReading } = await import("./read.ts"),
  { chosen, decide, rows } = await import("./clarify.ts"),
  { brief } = await import("./create.ts");

test("the terms the AI read are kept on the need; those of a sample answer or of another text are not", () => {
  const terms = ["Freelance preferred", "On site 2 days a week, Thursday fixed"],
    kept = () => {
      const n = Object.create(null);
      brief(Object.assign(Object.create(null), { real: false, crm: [], needs: [] }), n);
      return n.terms;
    };
  quietly(() => takeReading({ terms, criteria: [] }, true));
  assert.deepEqual([S.terms, kept()], [terms, terms]);
  quietly(() => takeReading({ terms, criteria: [], sample: true }, true));
  assert.deepEqual([S.terms, kept()], [[], undefined]);
  quietly(() => takeReading({ terms, criteria: [] }, true));
  putText("We need another person.");
  assert.deepEqual(S.terms, []);
});

const line = (name: string, more: object) => ({ name, what: `${name}.`, quote: name, origin: "stated", ...more }),
  READING = {
    criteria: [
      line("Payroll", { type: "hard", importance: "must", weight: 3, where: "profile" }),
      line("Insurance sector", { type: "soft", importance: "important", weight: 2, where: "profile" }),
      line("Spanish", { type: "soft", importance: "nice", weight: 1, where: "profile" }),
      line("Work permit", { type: "hard", importance: "must", where: "call" }),
      line("Start in March", { type: "soft", importance: "important", where: "call" })
    ]
  },
  marks = () => rows(S).map(c => [c.name, chosen(S, c)]);

test("each line of a reading starts on its own mark, and what only a call can settle starts as a question, out of the score", () => {
  quietly(() => takeReading(READING, true));
  assert.deepEqual(marks(), [
    ["Payroll", "must"],
    ["Insurance sector", "important"],
    ["Spanish", "nice"],
    ["Work permit", "callMust"],
    ["Start in March", "call"]
  ]);
  assert.deepEqual(
    S.ac.map(c => [c.name, S.w[c.id]]),
    [
      ["Payroll", undefined],
      ["Insurance sector", 67],
      ["Spanish", 33]
    ]
  );
  const n = Object.create(null);
  brief(Object.assign(Object.create(null), { real: false, crm: [], needs: [] }), n);
  assert.deepEqual(n.callQuestions, ["Must-have · Work permit", "Start in March"]);
});

test("the text read again: what the person decided stays, on the list or for the call, and the rest is read anew", () => {
  quietly(() => takeReading(READING, true));
  const of = (name: string) => rows(S).find(c => c.name === name);
  decide(S, of("Work permit"), "must", () => {});
  decide(S, of("Spanish"), "call", () => {});
  quietly(() =>
    takeReading({ criteria: [READING.criteria[3], line("Notice period", { type: "soft", where: "call" })] }, true)
  );
  assert.deepEqual(marks(), [
    ["Work permit", "must"],
    ["Notice period", "call"],
    ["Spanish", "call"]
  ]);
});

test("a question for the call that has its answer stays when the text is read again in other words", () => {
  Object.assign(S, { ac: [], calls: [] });
  quietly(() => takeReading({ criteria: [line("Work permit", { type: "hard", where: "call" })] }, true));
  S.answers = { "Work permit": "The client sponsors a visa" };
  quietly(() => takeReading({ criteria: [line("Right to work in the EU", { type: "hard", where: "call" })] }, true));
  assert.deepEqual(
    S.calls.map(c => c.name),
    ["Right to work in the EU", "Work permit"]
  );
  S.answers = {};
});

test("a question the reader asked, once answered, stays when the next reading asks another, and no two lines share an id", () => {
  Object.assign(S, { ac: [], calls: [], followUps: [], answers: {} });
  quietly(() => takeReading({ criteria: [], questions: ["Is remote work allowed?"] }, true));
  S.answers = { "Is remote work allowed?": "Two days a week" };
  quietly(() => takeReading({ criteria: [], questions: ["Who decides on the hire?"] }, true));
  assert.deepEqual(S.calls.map(c => c.name).toSorted(), ["Is remote work allowed?", "Who decides on the hire?"]);
  assert.equal(new Set(S.calls.map(c => c.id)).size, 2);
  S.answers = {};
});
