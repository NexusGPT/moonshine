/* The lines of the editable box read back as the text that was written in, empty lines and all. Invented data only.
   Run: node --test public/app/ui/need/brief/editor.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { readLines, writeLines } from "./editor.ts";

const { window } = new JSDOM("<!doctype html><body></body>");
for (const name of ["document", "Node", "NodeFilter"] as const)
  Object.defineProperty(globalThis, name, { value: window[name], configurable: true });

const TEXTS = [
  "",
  "One line",
  "First paragraph.\n\nSecond paragraph.",
  "A title\n- one\n- two\n\n[x] done\n\n\nlast",
  "\nstarts empty",
  "ends empty\n"
];

test("what is written in the box reads back the same", () => {
  const box = document.createElement("div");
  for (const text of TEXTS) {
    writeLines(box, text);
    assert.equal(readLines(box), text);
  }
});

test("words typed before the first line element belong to the first line", () => {
  const box = document.createElement("div"),
    second = document.createElement("div");
  second.append("two");
  box.append("o", "ne", second);
  assert.equal(readLines(box), "one\ntwo");
});
