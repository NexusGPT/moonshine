/* The characters of a line are found on the page, whatever elements hold them. Invented data only.
   Run: node --test public/app/ui/need/brief/editor.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { rangeOf } from "./editor.ts";

const { window } = new JSDOM("<!doctype html><body></body>");
for (const name of ["document", "Node", "NodeFilter"] as const)
  Object.defineProperty(globalThis, name, { value: window[name], configurable: true });

test("a word found in a line is ranged over the text that holds it", () => {
  const line = document.createElement("div");
  line.append("Grid work in Antwerp");
  assert.equal(rangeOf(line, 13, 20)?.toString(), "Antwerp");
  assert.equal(rangeOf(line, 13, 40), null);
});
