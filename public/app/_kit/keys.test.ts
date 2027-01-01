/* The keyboard in the shared parts. Run: node --test public/app/_kit/keys.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { dayAfter } from "./react/calendar.ts";
import { wrapped } from "./react/focus.ts";
import { undoFor } from "./undo-key.ts";

test("Tab stays inside: after the last control comes the first, before the first the last", () => {
  assert.equal(wrapped(2, 3, false), 0);
  assert.equal(wrapped(0, 3, true), 2);
  assert.equal(wrapped(1, 3, false), -1, "in the middle the browser's own next one is inside");
  assert.equal(wrapped(-1, 3, false), 0, "the box itself holds the focus");
  assert.equal(wrapped(0, 1, false), 0, "one control keeps it");
});

test("the calendar goes by day, week and month, over the ends of months and years", () => {
  assert.equal(dayAfter("2026-12-31", "ArrowRight"), "2027-01-01");
  assert.equal(dayAfter("2026-03-01", "ArrowLeft"), "2026-02-28");
  assert.equal(dayAfter("2026-12-28", "ArrowDown"), "2027-01-04");
  assert.equal(dayAfter("2026-12-04", "ArrowUp"), "2026-11-27");
  assert.equal(dayAfter("2026-01-31", "PageDown"), "2026-02-28");
  assert.equal(dayAfter("2026-03-31", "PageUp"), "2026-02-28");
  assert.equal(dayAfter("2026-03-31", "Enter"), "");
});

test("Z is the message's Undo, but a letter in a field and part of the computer's own keys", () => {
  const z = { key: "z", metaKey: false, ctrlKey: false, altKey: false },
    offer = () => "undo";
  assert.equal(undoFor(z, null, offer), "undo");
  assert.equal(undoFor({ ...z, key: "Z" }, { tagName: "BUTTON" }, offer), "undo");
  assert.equal(undoFor(z, { tagName: "INPUT" }, offer), null);
  assert.equal(undoFor(z, { tagName: "DIV", isContentEditable: true }, offer), null);
  assert.equal(undoFor({ ...z, metaKey: true }, null, offer), null);
  assert.equal(
    undoFor(z, null, () => null),
    null,
    "no message offers anything"
  );
});
