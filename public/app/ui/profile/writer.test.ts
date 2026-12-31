/* Writing to the CRM: a question the CRM did not answer is asked again, and a series of new records stops when its window is closed
   without writing. Invented data only. Run: node --test public/app/ui/profile/writer.test.ts */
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
const { writeToCrm } = await import("../people/actions.ts");
const { AppCrmWrite } = await import("../crm-write.ts");
/** what a test needs of the app */
const part = v => v;
const flush = async () => {
  for (let i = 0; i < 20; i++) await new Promise(r => setImmediate(r));
};

test("a CRM that did not answer is asked again, and is not said to be off", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    if (calls === 1) throw new Error("no network");
    return Response.json({ enabled: true, fields: null });
  };
  const K = part({ redraw() {} });
  crmWriter(K);
  await flush();
  assert.match(crmWriter(K).why, /did not answer/);
  assert.equal(calls, 1, "not asked again on every drawing");
  t.mock.timers.tick(10_000);
  crmWriter(K);
  await flush();
  assert.deepEqual([calls, crmWriter(K).on], [2, true]);
});

test("closing the window of one person stops the series, with the number added", async t => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const opened: string[] = [],
    said: string[] = [];
  let open = false;
  Object.assign(AppCrmWrite, {
    open: (p: { id: string }) => {
      opened.push(p.id);
      open = true;
    },
    isOpen: () => open
  });
  const people = ["a", "b", "c"].map(id => ({ id, name: id })),
    K = part({ P: people, idx: () => 0, redraw() {}, toast: (words: string) => said.push(words), first: () => "A" });
  writeToCrm(K, part(people));
  open = false; /* closed with nothing written */
  t.mock.timers.tick(400);
  assert.deepEqual(opened, ["a"]);
  assert.deepEqual(said, ["Stopped: 0 of 3 added to the CRM"]);
});
