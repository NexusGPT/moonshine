import assert from "node:assert/strict";
import { test } from "node:test";
import { asking, matching, mentionBefore, pieces } from "./text.ts";

const people = [{ name: "Ann Sample" }, { name: "Ann Sample Junior" }, { name: "Zoé Invented" }];
const files = [{ name: "CV.pdf" }, { name: "Ann CV.pdf" }];

test("a mention takes the longest name, a file name is found, other text stays", () => {
  assert.deepEqual(
    pieces("Ask @Ann Sample Junior for Ann CV.pdf now", people, files).map(p => [
      p.text,
      p.mention?.name,
      p.file?.name
    ]),
    [
      ["Ask ", undefined, undefined],
      ["@Ann Sample Junior", "Ann Sample Junior", undefined],
      [" for ", undefined, undefined],
      ["Ann CV.pdf", undefined, "Ann CV.pdf"],
      [" now", undefined, undefined]
    ]
  );
  assert.deepEqual(pieces("@Nobody here", [], []), [{ text: "@Nobody here" }]);
});

test("the list is asked for after an @ and not after a whole name", () => {
  const names = people.map(p => p.name);
  assert.deepEqual(asking("Ask @Zo", 7, names), { at: 4, q: "Zo" });
  assert.equal(asking("Ask @Ann Sample ", 16, names), null);
  assert.equal(asking("mail@host", 9, names), null);
});

test("search ignores case and accents, on any word", () => {
  assert.deepEqual(
    matching(people, "zoe").map(p => p.name),
    ["Zoé Invented"]
  );
  assert.equal(matching(people, "sam").length, 2);
});

test("one Backspace takes the whole name", () => {
  assert.equal(mentionBefore("Ask @Zoé Invented", 17, ["Zoé Invented"]), 4);
  assert.equal(mentionBefore("Ask Zoé Invented", 16, ["Zoé Invented"]), null);
});
