/* "A person at a client is ruled out", as the Team screen says it, held where a message would go. A scratch database, invented data.
   Run: DATABASE_URL="postgres://app@127.0.0.1:54397/app_test" node --test server/app/rules/own-clients.test.ts */
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { contactRules } from "../routes/v3/similar.ts";
import { ruleOf } from "../schedule/person.ts";
import { ruledOut } from "./own-clients.ts";
import { putDoc, scratchDatabase } from "../schedule/tests/_scratch.ts";
import { clientOf, employersNow } from "../../../src/at-client.ts";

const RULED = "works at a company the agency does not recruit from";
let s: Awaited<ReturnType<typeof scratchDatabase>>;
before(async () => {
  s = await scratchDatabase();
  await putDoc(s.db, "x.needs", {
    v: 1,
    d: [
      { uid: "n1", need: "Data Engineer", client: "Brivane", state: "open" },
      { uid: "n2", need: "Planner", client: "", state: "open" }
    ]
  });
  await putDoc(s.db, "x.sequences", {
    v: 1,
    d: {
      list: [
        { id: "s1", need: 0, needId: "n1" },
        { id: "s2", need: 1, needId: "n2" }
      ],
      enrolled: {},
      runs: {}
    }
  });
});
after(() => s?.drop());

const rules = (d: object) => putDoc(s.db, "x.team", { v: 1, d: { rules: d } });
/** Why a sequence may not write to somebody whose last two posts are these, the first one still theirs. */
const why = async (company: string, sequence = "s1", before = "Talmerei") =>
  (await contactRules(s.db, new Date("2026-12-09T11:00:00Z"))).refusal(
    ruleOf(
      {
        id: "p1",
        positions: [
          { company, to: null },
          { company: before, to: 2024 }
        ]
      },
      null,
      null
    ),
    sequence
  );

test("nobody set the rule: somebody at the client of a need is held, and somebody who left it is not", async () => {
  assert.equal(await why("Brivane Ghent"), RULED);
  assert.equal(await why("Brivanell"), null, "another company whose name only starts the same");
  assert.equal(await why("Talmerei", "s1", "Brivane"), null);
});

test("the list a person saved is the one that holds, and an empty one holds nobody of another need's client", async () => {
  await rules({ cliEdited: true, clients: ["Talmerei"] });
  assert.equal(await why("Talmerei", "s2"), RULED);
  assert.equal(await why("Brivane", "s2"), null);
  await rules({ cliEdited: true, clients: [] });
  assert.equal(await why("Brivane", "s2"), null);
});

test("whatever the list says, nobody is taken from the client of the need itself, nor from the agency", async () => {
  await rules({ cliEdited: true, clients: [], agency: "Folio Search" });
  assert.equal(await why("Brivane"), RULED, "the need is for Brivane");
  assert.equal(await why("Folio Search Ghent", "s2"), RULED, "a colleague");
  assert.equal(await why("Talmerei"), null);
  const { refusal } = await contactRules(s.db, new Date("2026-12-09T11:00:00Z")),
    at = (company: string) => ({ experience: [{ current: true, company }] });
  assert.equal(await refusal(at("Brivane"), null, "n1"), RULED, "asked for a need, before any sequence");
  assert.equal(await refusal(at("Brivane"), null, "n2"), null);
  await rules({ cliEdited: true, clients: [], back: ["p1"], why: { p1: { scope: "Data Engineer", reason: "" } } });
  assert.equal(await why("Brivane"), null, "a person decided otherwise for this need");
});

test("somebody brought back may be written to: for the need named there, or for every need", async () => {
  await rules({ back: ["p1"], why: { p1: { scope: "Data Engineer", reason: "" } } });
  assert.equal(await why("Brivane", "s1"), null);
  assert.equal(await why("Brivane", "s2"), RULED);
  await rules({ back: ["p1"], why: { p1: { scope: "every need", reason: "" } } });
  assert.equal(await why("Brivane", "s2"), null);
});

test("the companies told to a people search are names, each once: a need with no client gives none", () => {
  const needs = [{ need: "Buyer", client: "No client" }, { need: "Planner", client: "Brivane" }, { need: "Cook" }];
  const { companies } = ruledOut(null, { allowed: false, needs });
  assert.deepEqual(companies(needs[0]), ["Brivane"]);
  assert.deepEqual(companies(needs[1]), ["Brivane"]);
});

test("a client's name is read as whole words, whatever its last sign, and a need with no client rules out nobody", () => {
  assert.equal(clientOf(["Électra Services"], ["", "Électra"]), "Électra");
  assert.equal(clientOf(["Brivane (Ghent)"], ["Brivane (Ghent)"]), "Brivane (Ghent)");
  assert.equal(clientOf(["Harbour"], [""]), undefined);
  assert.equal(clientOf(["Brivanell"], ["Brivane"]), undefined);
});

test("a client is the same one however its legal form is written, or left out", () => {
  for (const [client, employer] of [
    ["Brivane SA", "Brivane S.A."],
    ["Brivane S.A.", "BRIVANE"],
    ["Brivane", "Data Engineer at Brivane S.A. in Ghent"],
    ["Brivane", "Brivane.io"],
    ["Brivane", "Engineer.Brivane"],
    ["Brivane.io", "Brivane.io Ghent"],
    ["Brivane Co", "Brivane Co"],
    ["Co", "Brivane Co"]
  ])
    assert.equal(clientOf([employer], [client]), client, `${client}, ${employer}`);
});

test("the employers of a person: those they have not left, else the line that says what they do now", () => {
  const current = "Data Engineer at Brivane";
  assert.deepEqual(
    employersNow({ current, positions: [{ company: "Talmerei" }, { company: "Brivane", to: "2024" }] }),
    ["Talmerei"]
  );
  assert.deepEqual(employersNow({ current, positions: [{ company: "Brivane", to: "2024" }] }), []);
  assert.deepEqual(employersNow({ current, positions: [{ company: "Brivane", to: "now" }] }), ["Brivane"]);
  assert.deepEqual(employersNow({ current, positions: [] }), [current]);
  assert.deepEqual(employersNow({}), []);
});
