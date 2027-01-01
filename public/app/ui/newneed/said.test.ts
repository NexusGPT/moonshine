/* What a typed job text fills, and what New need asks or says (invented text). Run: node --test public/app/ui/newneed/said.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { factsIn, findsNobody, titleIn } from "./facts-in.ts";

const TEXT =
  "We are looking for a site manager in Antwerp for a large logistics building project. At least 5 years of experience managing building sites. Dutch is required (spoken and written), English is a plus. Fixed contract, start as soon as possible. Ask on the first call what the notice period is. Salary 4500 to 5500 euro gross per month.";

test("a text that states its contract and salary fills them", () => {
  assert.deepEqual(factsIn(TEXT), { contract: "Fixed term", salary: "4500 to 5500 euro gross per month" });
});

test("other words for the facts", () => {
  assert.deepEqual(factsIn("A permanent role, 3 days a week on site."), {
    contract: "Permanent",
    onsite: "3 days a week"
  });
  assert.deepEqual(factsIn("Freelance, day rate of €650. Fully remote."), {
    contract: "Freelance",
    onsite: "Remote",
    salary: "€650"
  });
  assert.deepEqual(factsIn("Five years of experience."), {});
  for (const said of ["hybrid, 2 days on site per week", "2 days on-site a week", "2 days in the office per week"])
    assert.deepEqual(factsIn(said), { onsite: "2 days a week" }, said);
  assert.deepEqual(factsIn("2 days remote per week"), {}, "days at home are no days on site");
});

test("a title does not start with the words that ask for it", () => {
  assert.equal(titleIn("for a site manager"), "site manager");
  assert.equal(titleIn("We are looking for an experienced contract manager"), "experienced contract manager");
  assert.equal(titleIn("Contract manager"), "Contract manager");
});

test("a search finds nobody only when it was counted and both counts are zero", () => {
  assert.equal(findsNobody(0, null), true);
  assert.equal(findsNobody(0, 0), true);
  assert.equal(findsNobody(0, 3), false);
  assert.equal(findsNobody(12, 0), false);
  assert.equal(findsNobody(null, 0), false);
});

test("weights set by hand that a pick replaces are said, and come back", async () => {
  const { S } = await import("./state.ts"),
    { replacing } = await import("./weights.ts");
  Object.assign(S, { wby: "hand", w: { a: 70, b: 30 } });
  let back: (() => void) | undefined;
  replacing(
    () => Object.assign(S, { wby: null, w: { a: 50, b: 50 } }),
    undo => {
      back = undo;
    }
  );
  assert.ok(back, "said");
  back();
  assert.deepEqual([S.wby, S.w], ["hand", { a: 70, b: 30 }]);
  back = undefined;
  Object.assign(S, { wby: null });
  replacing(
    () => Object.assign(S, { w: { a: 10, b: 90 } }),
    undo => {
      back = undo;
    }
  );
  assert.equal(back, undefined, "weights nobody set are replaced without a word");
});
