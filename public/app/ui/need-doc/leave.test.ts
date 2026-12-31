/* What is typed in a need's job text survives a page that closes in the same moment: it is in what leaves with the page. Invented data
   only. Run: node --test public/app/ui/need-doc/leave.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { openPage } from "../tests/open-page.ts";

const { sent, window } = await openPage({});
const { AppStore } = await import("../store.ts"),
  { typeText, textOf } = await import("./text.ts");
const X = { save: (key: string) => AppStore.save(key === "needs" ? "x.needs" : key) };
const need = { client: "Kadenwyck Foods SA", need: "Field sales lead", uid: "need-1", id: "n1" };

test("words typed just before the page closes leave with it, in the need's document", async () => {
  textOf(need);
  typeText(X, need, "Typed a moment before the tab closed");
  window.dispatchEvent(new window.Event("pagehide"));
  await new Promise(r => setImmediate(r));
  const [address] = Object.keys(sent).filter(a => a.includes("/state/needdoc."));
  assert.ok(address, "the document was sent");
  assert.match(sent[address], /Typed a moment before the tab closed/);
});
