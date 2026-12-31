/* Text a colleague's page stored never becomes part of this page: a file's kind names a class in the viewer, a score is written by the older code as markup. Invented data only.
   Run: node --test public/app/ui/stored-text.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { openPage } from "./tests/open-page.ts";

const MARKUP = 'pdf"><img src="x" data-planted>';
await openPage({});
const { APP: K } = await import("../_kit/app.ts"),
  { kindClass } = await import("./need-doc/kinds.ts");

/* the viewer is React, which writes text as text: what is left to check is the class a stored kind may name */
test("a file whose stored kind is markup is a file of no known kind", () => {
  assert.equal(kindClass(MARKUP), "k-other");
  assert.equal(kindClass("constructor"), "k-other");
  assert.equal(kindClass("pdf"), "k-pdf");
});

test("a score that is markup is written as text", () => {
  const box = document.createElement("div");
  box.innerHTML = K.ring({ score: JSON.parse(JSON.stringify(MARKUP)) });
  assert.equal(box.querySelector("[data-planted]"), null);
});
