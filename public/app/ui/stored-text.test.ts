/* Text a colleague's page stored never becomes part of this page: a file's kind and a suggestion's are written into the need's document,
   which draws them as markup. Invented data only.
   Run: node --test public/app/ui/stored-text.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { openPage } from "./tests/open-page.ts";

const MARKUP = 'pdf"><img src="x" data-planted>';
await openPage({});
const { APP: K } = await import("../_kit/app.ts"),
  { O01NEEDDOC } = await import("./need-doc.ts");

test("a file whose stored kind is markup opens as a file of no known kind", async () => {
  const slot = document.body.appendChild(document.createElement("div"));
  const viewer = O01NEEDDOC.openFiles({
    K,
    slot,
    key: "f1",
    files: [{ id: "f1", name: "plan.xyz", kind: MARKUP, size: 12, read: async () => new Uint8Array([1]) }]
  });
  assert.ok(viewer);
  await new Promise(r => setTimeout(r, 50));
  assert.ok(document.querySelector(".ned-fi.k-other"), "the viewer is drawn");
  assert.equal(document.querySelector("[data-planted]"), null);
  viewer.destroy();
});

test("a score that is markup is written as text", () => {
  const box = document.createElement("div");
  box.innerHTML = K.ring({ score: JSON.parse(JSON.stringify(MARKUP)) });
  assert.equal(box.querySelector("[data-planted]"), null);
});
