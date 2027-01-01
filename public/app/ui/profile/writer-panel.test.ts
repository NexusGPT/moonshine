/* The button "Create the record" stands in the side panel of the People page too: it is drawn again when the CRM has answered.
   Invented data only. Run: node --test public/app/ui/profile/writer-panel.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyPage } from "../../../../scripts/lib/load-tsx.ts";
import "../screen-need.ts"; /* first: the screens import each other */
import { start as startKit } from "../../_kit/app.ts";
import { start as startCopy } from "../copy.ts";
import { shared } from "../shared.ts";
import { start as startStore } from "../store.ts";
import { start as startWords } from "../words.ts";

emptyPage();
history.replaceState(null, "", "/?nostore=1");
document.body.innerHTML = '<div id="app"></div><div id="view"></div><div id="toast"></div>';
Object.assign(shared, {
  O01: () => ({ real: true, needs: [], open: { i: 0 }, openNeeds: () => [], ui: {}, save() {} })
});
startWords();
startStore();
startCopy();
startKit();
const { crmWriter } = await import("./actions.ts");
const part = v => v;
const flush = async () => {
  for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r));
};

test("the answer of the CRM draws the panel again, on a page other than the person's own", async () => {
  document.body.dataset.cur = "o01-people";
  document.body.innerHTML += '<button data-pf-crm="">Create the record</button>';
  globalThis.fetch = async () => Response.json({ enabled: true, fields: null });
  let drawnAgain = 0;
  const K = part({ redraw: () => drawnAgain++ });
  crmWriter(K);
  await flush();
  assert.equal(drawnAgain, 1);
});
