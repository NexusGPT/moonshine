/* The line over the people of a need says that a search stopped for credits. Invented data only.
   Run: node --test public/app/ui/need/running.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyPage } from "../../../../scripts/lib/load-tsx.ts";

emptyPage();
await import("../screen-need.ts");
const { creditsSaid } = await import("./running.tsx"),
  { start } = await import("../words.ts");
start();

test("a run that stopped for credits is said in words; any other state says nothing", () => {
  assert.match(creditsSaid([{ pdlMiss: { t: "credits" } }]), /has no credits left$/);
  assert.match(
    creditsSaid([{ pdlMiss: { t: "credits", v: "renidly" } }]),
    /, the paid people search, has no credits left$/
  );
  assert.equal(creditsSaid([{ pdlMiss: { t: "run", msg: "no answer" } }, {}]), "");
});
