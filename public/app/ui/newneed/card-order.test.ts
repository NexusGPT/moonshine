/* The words of the Search card of a new need (invented search). Run: node --test public/app/ui/newneed/card-order.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { inWindowOrder } from "./card-order.ts";

const WINDOW = ["titles", "level", "ind", "loc", "key", "lang"];
/* the database gives the fields of a stored search back in an order of its own: short names first */
const stored = {
  ind: { inc: ["retail"] },
  key: { inc: ["ok"] },
  loc: { inc: ["Bruges"] },
  lang: { inc: ["Dutch"] },
  titles: { inc: ["Store manager"] }
};

test("the card says the same words in the same order before and after a reload: the title is not pushed off", () => {
  assert.deepEqual(inWindowOrder(stored, WINDOW).slice(0, 4), ["Store manager", "retail", "Bruges", "ok"]);
});

test("a field the window does not list is said last, never lost", () => {
  assert.deepEqual(inWindowOrder({ new: { inc: ["x"] }, loc: { inc: ["Ghent"] } }, WINDOW), ["Ghent", "x"]);
});
