/* The picture of a person a search found: letters drawn first get it in place, and a run is asked once. Invented data only.
   Run: node --test public/app/_kit/faces.test.ts */
import "../../../scripts/lib/load-tsx.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyPage } from "../../../scripts/lib/load-tsx.ts";

emptyPage();
const { faceOf, saw, wanting } = await import("./faces.ts");

test("letters that are drawn get the picture their run knows, and the run is asked once", async () => {
  const asked: string[] = [],
    url = "https://pictures.example/ann.jpg";
  globalThis.fetch = async (to: string | URL | Request) => {
    asked.push(String(to));
    return Response.json({
      people: [
        { id: "1", picture: url },
        { id: "2", picture: "http://not-safe.example/x.jpg" }
      ]
    });
  };
  const ann = { id: "pdl-1", runId: "run-a" },
    bo = { id: "pdl-2", runId: "run-a" };
  document.body.innerHTML = '<span class="av" data-face="pdl-1">AN</span><span class="av" data-face="pdl-2">BO</span>';
  assert.deepEqual([wanting(ann), wanting(bo)], [true, true]);
  await new Promise(r => setTimeout(r, 20));
  assert.equal(asked.length, 1);
  assert.equal(document.querySelector("img")?.src, url);
  assert.equal(document.querySelectorAll("img").length, 1, "an address that is not https is no picture");
  assert.deepEqual([faceOf(ann), faceOf(bo), wanting(ann)], [url, "", false]);
  wanting(bo);
  await new Promise(r => setTimeout(r, 20));
  assert.equal(asked.length, 1);
});

test("a person of no run, or whose picture a search told, asks nothing", () => {
  saw("pdl-3", "https://pictures.example/cy.jpg");
  assert.deepEqual([wanting({ id: "pdl-3", runId: "run-b" }), wanting({ id: "7" })], [false, false]);
});
