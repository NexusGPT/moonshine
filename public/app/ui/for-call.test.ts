/* A new draft of a need's criteria from its job text: what is read on a profile, and what waits for the first call. Invented lines.
   Run: node --test public/app/ui/for-call.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { drafted } from "./for-call.ts";

const line = (name: string, more: object) => ({ name, type: "soft", ...more });

test("a new draft keeps what only a call settles out of the criteria, and adds it to the questions the need has", () => {
  const { read, questions } = drafted(
    [
      line("Payroll", { type: "hard", where: "profile" }),
      line("Work permit", { type: "hard", where: "call" }),
      line("Start in March", { where: "call" }),
      line("Spanish", {})
    ],
    ["Why do they want to leave?", "Start in March"]
  );
  assert.deepEqual(
    read.map(c => c.name),
    ["Payroll", "Spanish"]
  );
  assert.deepEqual(questions, ["Why do they want to leave?", "Start in March", "Must-have · Work permit"]);
});

test("a question the need has already stays as the recruiter left it, whatever mark the new draft gives it", () => {
  const asked = ["Work permit", "Must-have · Start in March"];
  assert.deepEqual(
    drafted([line("work permit", { type: "hard", where: "call" }), line("Start in March", { where: "call" })], asked)
      .questions,
    asked
  );
});
