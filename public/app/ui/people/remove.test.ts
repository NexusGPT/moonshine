/* Taking people off the People page: someone of a file leaves through the server and can come back, someone added here stays the page's
   own affair, and nobody of the CRM is touched. Invented data only. Run: node --test public/app/ui/people/remove.test.ts */
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { emptyPage } from "../../../../scripts/lib/load-tsx.ts";
import { start as startKit } from "../../_kit/app.ts";
import { O01COPY, O01COPYMAKE, start as startCopy } from "../copy.ts";
import { shared } from "../shared.ts";
import { start as startStore } from "../store.ts";
import { start as startWords } from "../words.ts";

const window = emptyPage();
/* jsdom draws no dialog */
Object.assign(window.HTMLDialogElement.prototype, {
  showModal(this: HTMLDialogElement) {
    this.open = true;
  },
  close(this: HTMLDialogElement) {
    this.open = false;
  }
});
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, CustomEvent: window.CustomEvent });
history.replaceState(null, "", "/?nostore=1");
startWords();
startStore();
startCopy();
Object.assign(shared, { O01: () => ({ real: true, needs: [], open: { i: 0 }, openNeeds: () => [] }) });
Object.assign(O01COPY, O01COPYMAKE({ mode: "real" }));
for (const id of ["app", "view", "toast"])
  document.body.appendChild(Object.assign(document.createElement("div"), { id }));
const FILE = "candidate:file-0a1b2c3d-2",
  P = [
    { id: FILE, short: "Ann O.", bo: { id: FILE } },
    { id: "typed-1", short: "Bo L." },
    { id: "candidate:7", short: "Cy V.", bo: { id: "candidate:7" } }
  ];
Object.assign(shared, { DATA: { people: P, criteria: [] } });
startKit();
const { APP } = await import("../../_kit/app.ts");
const { Q, load, mode, page } = await import("./members.ts");
const { CP } = await import("./copy.ts");
const { askRemove, remove } = await import("./actions.ts");
const { Windows } = await import("./windows.tsx");
/** what a test needs of the app */
const part = v => v;

const said: string[] = [];
const sent: object[] = [];
let status = 200;
const K = Object.assign(
  APP,
  part({
    P,
    redraw() {},
    av: () => "",
    toast: (t: string) => said.push(t)
  })
);
Object.assign(globalThis, {
  fetch: async (url: string, init?: RequestInit) => {
    if (url.endsWith("/import/remove")) sent.push(JSON.parse(String(init?.body)));
    return Response.json({ changed: 1 }, { status: url.endsWith("/import/remove") ? status : 200 });
  }
});
beforeEach(() => {
  Q.last = "loaded";
  load(K);
  mode.copy = true;
  page.T = part({ state: { tick: new Set() }, ask() {} });
  Q.removed = new Map();
  said.length = sent.length = 0;
  status = 200;
});

test("someone of a file leaves through the server, someone added here by the page, and the CRM's own stays", async () => {
  askRemove(K, K.P);
  assert.deepEqual(Q.rm, [0, 1], "the CRM says who is in it");
  await remove(K);
  assert.deepEqual(sent, [{ ids: [FILE], back: false }]);
  assert.deepEqual([...Q.removed.keys()], [1]);
  assert.equal(said.at(-1), "2 people removed. Restore from Removed");
});

test("when the server does not answer, nobody is removed and it is said", async () => {
  status = 500;
  askRemove(K, K.P);
  await remove(K);
  assert.equal(Q.removed.size, 0);
  assert.equal(said.at(-1), "Nobody was removed. Try again.");
});

test("Removed people says how long they stay, and brings one of a file back", async () => {
  CP.gone = part({
    total: 2,
    people: [
      { id: FILE, name: "Ann Oru", title: "Buyer", daysLeft: 30 },
      { id: "candidate:9", name: "Di Pen", title: "Buyer", daysLeft: 4 }
    ]
  });
  Q.sheet = "removed";
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  await act(async () => root.render(createElement(Windows, { K })));
  const back = document.querySelectorAll<HTMLElement>("[data-pp-restore]");
  assert.deepEqual(
    [...back].map(b => b.dataset.ppRestore),
    [FILE],
    "the CRM alone brings back its own"
  );
  await act(async () => {
    back[0].click();
    await new Promise(r => setTimeout(r, 20));
  });
  assert.deepEqual(sent, [{ ids: [FILE], back: true }]);
  assert.equal(said.at(-1), "Ann Oru restored");
  await act(async () => root.unmount());
});
