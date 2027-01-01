/* A value of an own field is marked to save the moment it is written, so a tab closed while the store is busy keeps it.
   Invented data only. Run: node --test public/app/ui/fields/store.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { openPage } from "../tests/open-page.ts";

await openPage({});
const { AppStore } = await import("../store.ts"),
  { addField, saveValues, setValue } = await import("./store.ts");

test("a value is marked to save at once, while the store is still busy", () => {
  const marked: string[] = [],
    save = AppStore.save,
    flush = AppStore.flush;
  AppStore.save = key => {
    marked.push(key);
  };
  AppStore.flush = () => new Promise(() => {});
  const f = addField({ of: "client", n: "Rate", ty: "text" });
  setValue("client", "c-1", f.id, "high");
  saveValues("client");
  AppStore.save = save;
  AppStore.flush = flush;
  assert.ok(marked.includes("x.field-values.client"), marked.join());
});
