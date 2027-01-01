/* One filter too long for the server must not refuse the whole document of views. Run: node --test public/app/ui/views/store.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { viewsSchema } from "../../../../src/contracts/documents.ts";
import { openPage } from "../tests/open-page.ts";

await openPage({});
const { writeList } = await import("./store.ts"),
  { AppStore } = await import("../store.ts");

test("a filter text over the server's length is cut, and the document stays one it takes", () => {
  writeList("needs", {
    current: "all",
    views: [{ id: "all", n: "A".repeat(90), filters: [{ c: "name", op: "has", v: "x".repeat(600) }] }]
  });
  const d = AppStore.get("ui.views", { lists: {} }, 1);
  assert.equal(viewsSchema.safeParse(d).success, true);
});
