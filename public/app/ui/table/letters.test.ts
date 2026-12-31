/* When one letter may act: the words of the recruiter's test, typed on a cell, judge nobody. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { elsewhere, hold, mayAct, pressed } from "./letters.ts";

const key = (k: string, at: number) => ({ key: k, metaKey: false, ctrlKey: false, altKey: false, timeStamp: at });
const type = (text: string, step: number, from = 1000) =>
  [...text].map((k, i) => {
    const e = key(k, from + i * step);
    pressed(e);
    return mayAct(e, null);
  });

test("in a sentence only the first letter can act", () => {
  elsewhere();
  const may = type("From 1 March, n", 60);
  assert.equal(may.filter(Boolean).length, 1);
});

test("two keys in a row both act, however fast: J then K, G then H, yes then no", () => {
  for (const two of ["jk", "gh", "yn", "12"]) {
    elsewhere();
    assert.deepEqual(type(two, 40), [true, true], two);
  }
});

test("after a pause a letter is a key again", () => {
  elsewhere();
  type("From", 60);
  assert.deepEqual(type("m", 0, 3000), [true]);
});

test("a letter alone acts, and the same one again walks on", () => {
  elsewhere();
  assert.deepEqual(type("jjj", 100), [true, true, true]);
  assert.deepEqual(type("m", 0, 5000), [true]);
});

test("after words that went nowhere, the letters that judge stay still until Escape or a press elsewhere", () => {
  elsewhere();
  type("F", 0);
  hold();
  assert.deepEqual(type("m", 0, 9000), [false]);
  pressed(key("Escape", 9100));
  assert.deepEqual(type("m", 0, 12000), [true]);
  hold();
  elsewhere();
  assert.deepEqual(type("n", 0, 15000), [true]);
});
