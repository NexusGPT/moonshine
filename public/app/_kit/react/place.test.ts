/* A popup stays inside the window. Run: node --test public/app/_kit/react/place.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { place, readTime } from "./place.ts";

const win = { width: 1280, height: 720 };
const at = (left: number, top: number) => ({ left, top, right: left + 80, bottom: top + 30 });

test("under its button when there is room", () => {
  assert.deepEqual(place(at(100, 100), { width: 210, height: 200 }, win), {
    left: 100,
    top: 136,
    maxHeight: 200,
    up: false
  });
});
test("at the right edge it ends where its button ends", () => {
  assert.equal(place(at(1190, 100), { width: 210, height: 200 }, win).left, 1060);
});
test("at the foot it stands above, and never taller than the room", () => {
  const p = place(at(100, 660), { width: 210, height: 900 }, win);
  assert.equal(p.up, true);
  assert.equal(p.top, 8);
  assert.equal(p.maxHeight, 646);
});
test("a button half outside the window still gets a popup inside it", () => {
  assert.equal(place(at(-40, 100), { width: 210, height: 100 }, win).left, 8);
});

test("a time is read on the clock of 24 hours", () => {
  assert.deepEqual(["9", "930", "14:05", "23h59", "24:00", "9:60", "nine"].map(readTime), [
    "09:00",
    "09:30",
    "14:05",
    "23:59",
    "",
    "",
    ""
  ]);
});
