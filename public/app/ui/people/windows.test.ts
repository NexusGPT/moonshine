/* "Add a person" (windows.tsx) and the import window it opens. Invented data only.
   Run: node --test public/app/ui/people/windows.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { act, createElement } from "react";
import { emptyPage } from "../../../../scripts/lib/load-tsx.ts";
import { start as startCopy } from "../copy.ts";
import { shared } from "../shared.ts";
import { start as startStore } from "../store.ts";
import { start as startWords } from "../words.ts";

const window = emptyPage();
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true, CustomEvent: window.CustomEvent });
/* jsdom draws no dialog */
Object.assign(window.HTMLDialogElement.prototype, {
  showModal(this: HTMLDialogElement) {
    this.open = true;
  },
  close(this: HTMLDialogElement) {
    this.open = false;
  }
});
history.replaceState(null, "", "/?nostore=1");
startWords();
startStore();
startCopy();
for (const id of ["app", "toast"]) document.body.appendChild(Object.assign(document.createElement("div"), { id }));
Object.assign(shared, {
  O01: () => ({ real: true, needs: [], open: { i: 0 }, openNeeds: () => [], model: { score: () => 0 } }),
  DATA: { people: [], criteria: [] }
});
const kit = await import("../../_kit/app.ts");
kit.start();
/* read after the page is there: React looks at once what its input can do */
const { createRoot } = await import("react-dom/client");
const { Windows } = await import("./windows.tsx");
const { Q, newForm, page } = await import("./members.ts");
const { addPerson } = await import("./actions.ts");

test('"Import a file" keeps what was typed in "Add a person", and takes the place of an empty one', async () => {
  globalThis.fetch = async () => Response.json({});
  const root = createRoot(document.body.appendChild(document.createElement("div")));
  for (const [name, stays] of [
    ["Ann Oru", "new"],
    [" ", null]
  ] as const) {
    newForm({ name });
    Q.sheet = "new";
    await act(async () => {
      root.render(createElement(Windows, { K: kit.APP }));
    });
    const add = document.querySelector<HTMLElement>("[data-pp-import]");
    assert.ok(add);
    await act(async () => {
      add.click();
      /* its code comes with the press */
      for (let i = 0; i < 250 && !document.querySelector("[data-im-drop]"); i++)
        await new Promise(r => setTimeout(r, 20));
    });
    assert.ok(document.querySelector("[data-im-drop]"), "the import window is open");
    assert.deepEqual([Q.sheet, Q.np.name], [stays, name]);
  }
});

test("a person typed by hand whose address is in People already is opened, not added again; a shared name is only said", async () => {
  const people = kit.APP.P,
    link = "https://www.linkedin.com/in/ann-oru";
  Object.assign(kit.APP, { toast: () => {} });
  Object.assign(page, { T: { ask() {} } });
  newForm({ name: "Ann Oru", title: "Contract manager", company: "Quay Works", link });
  addPerson(kit.APP);
  assert.equal(people.length, 1);
  for (const typed of [link, "linkedin.com/in/Ann-Oru/?locale=en"]) {
    newForm({ name: "Ann M. Oru", link: typed });
    Object.assign(Q, { sheet: "new", open: null });
    addPerson(kit.APP);
    assert.deepEqual([people.length, Q.sheet, Q.open], [1, null, 0], typed);
  }

  const root = createRoot(document.body.appendChild(document.createElement("div"))),
    said = async (name: string) => {
      newForm({ name });
      Q.sheet = "new";
      await act(async () => root.render(createElement(Windows, { K: { ...kit.APP } })));
      return document.body.textContent?.includes("Already in People: Ann Oru, Contract manager at Quay Works");
    };
  assert.equal(await said("Ann Or"), false);
  assert.equal(await said(" ann  oru"), true);
  addPerson(kit.APP);
  assert.equal(people.length, 2, "two people can have one name");
  await act(async () => root.unmount());
  people.length = 0;
});
