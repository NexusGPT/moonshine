import test from "node:test";
import assert from "node:assert/strict";
import { personCsv } from "./file.ts";

test("a person's file writes words that start like a formula as words", () => {
  const text = personCsv({
    name: '=HYPERLINK("http://x.example","open")',
    title: "+32 2 000",
    company: "@invented",
    place: "-Ghent",
    emails: ["ines@example.com"],
    phones: []
  });
  const row = text.split("\n")[1];
  assert.equal(
    row,
    '"\'=HYPERLINK(""http://x.example"",""open"")","\'+32 2 000","\'@invented","\'-Ghent","ines@example.com",""'
  );
});
