/* People of the CRM copy that the app does not hold yet: each has a key of their own in the table of a search, and it leads back to them. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { shared } from "../shared.ts";
import { HELD, per, pid } from "./base.ts";
import { model } from "./model.ts";
import { linesOf } from "./own.ts";

/* the few parts of a page's object that a test needs */
const part = v => v;

test("two lines of the CRM that the app does not hold have two keys, and each key leads back to its person", () => {
  const K = part({ P: [{ id: "held", bo: { id: "h" } }] }),
    line = (id: string) => part({ name: id, bo: { id } }),
    a = line("sample-crm-1"),
    b = line("sample-crm-2");
  assert.notEqual(pid(K, a), pid(K, b));
  assert.equal(per(K, pid(K, a)), a);
  assert.equal(per(K, pid(K, b)), b);
  /* the list is read again: the same record keeps its key */
  assert.equal(pid(K, line("sample-crm-1")), pid(K, a));
  assert.equal(pid(K, K.P[0]), 0);
});

test("a search of the CRM by its words holds the lines it listed, so it never says that none of them is listed", () => {
  Object.assign(globalThis, { location: { search: "" } });
  const lines = ["sample-crm-1", "sample-crm-2"].map(id => ({ id, name: id })),
    searches = [{ name: "Placed before", src: "CRM", blines: lines, btotal: 2, found: 2 }],
    X = part({
      searches,
      real: true,
      groups: [],
      crm: { available: false, toPerson: (l: { id: string }) => ({ id: l.id, bo: { id: l.id } }) },
      count: (l: unknown[]) => l.length
    });
  shared.O01 = part(() => X);
  HELD.m = undefined;
  assert.equal(linesOf(model(part({ P: [] })).L[0]).length, 2);
});
