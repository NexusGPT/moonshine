/* "Add to the CRM" on the page of a person in a need: a CRM that names the fields it takes is written through the window, which shows
   them; one that names none takes the record this page shows. Invented data only.
   Run: node --test public/app/ui/profile/crm.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { type FunctionComponent, act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { emptyPage } from "../../../../scripts/lib/load-tsx.ts";
import "../screen-need.ts"; /* first: the screens import each other */
import { start as startKit } from "../../_kit/app.ts";
import { start as startCopy } from "../copy.ts";
import { shared } from "../shared.ts";
import { start as startStore } from "../store.ts";
import { start as startWords } from "../words.ts";

const window = emptyPage();
window.Element.prototype.scrollIntoView = () => {};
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
document.body.innerHTML = '<div id="app"></div>';
/* the parts of a page's object that a test needs */
const part = v => v;
Object.assign(shared, {
  O01: () => ({ real: true, needs: [], open: { i: 0, need: "Invented need" }, openNeeds: () => [], ui: {}, save() {} })
});
startWords();
startStore();
startCopy();
startKit();
const posts: unknown[] = [];
Object.assign(globalThis, {
  fetch: async (_: string, r: RequestInit) => {
    if (r.method === "POST") posts.push(r.body);
    return Response.json({ mode: "real", enabled: true, reason: null, fields: ["first", "last", "title"] });
  }
});
const { Crm } = await import("./crm.tsx");
const { AppCrmWrite } = await import("../crm-write.ts");

test("the page lists nothing the CRM may not take, and the button opens the window: nothing is written before", async () => {
  const p = { id: "web-1", name: "Sam Example", headline: "Planner", location: "Ghent", positions: [], skills: [] },
    K = part({ P: [p], redraw() {}, toast() {}, idx: () => 0, first: () => "Sam" }),
    page = document.body.appendChild(document.createElement("div")),
    root = createRoot(page),
    view: FunctionComponent = () => createElement(Crm, { K, p: part(p) }),
    draw = () =>
      act(async () => {
        root.render(createElement(view));
        await new Promise(r => setTimeout(r, 20));
      });
  await draw();
  await draw();
  assert.doesNotMatch(page.textContent ?? "", /Source|Location|would create this candidate record/);
  await act(async () => {
    page.querySelector<HTMLElement>("[data-pf-crm]")?.click();
    await new Promise(r => setTimeout(r, 60));
  });
  assert.equal(AppCrmWrite.isOpen(), true);
  assert.match(document.querySelector("dialog")?.textContent ?? "", /3 fields will be written/);
  assert.deepEqual(posts, []);
  await act(async () => {
    AppCrmWrite.close();
    root.unmount();
  });
});
