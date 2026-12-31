/* The words of the import window (window.tsx). Invented data only. Run: node --test public/app/ui/import/window.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { act } from "react";
import { emptyPage } from "../../../../scripts/lib/load-tsx.ts";
import type { ImportCheck } from "../../../../src/contracts/import.ts";
import { start as startCopy } from "../copy.ts";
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
const I = await import("./state.ts");
const { show } = await import("./window.tsx");

const settled = () => new Promise(r => setTimeout(r, 20));

test('someone already here marked "Do not contact" in the file: the window says that only e-mail stops', async () => {
  const check: ImportCheck = {
    columns: [{ at: 0, heading: "Name", sample: "Ann Oru", to: "name" }],
    add: 0,
    here: { n: 2, first: [] },
    optOuts: 0,
    onlyEmail: 1,
    unread: { n: 0, first: [] }
  };
  globalThis.fetch = async () => Response.json(check);
  await act(async () => {
    show(false);
    await settled();
    await I.take(new File(["Name,DNC\nAnn Oru,x\nBo Lim,\n"], "people.csv"));
    await settled();
  });
  assert.equal(
    document.querySelector("[data-im-only-email]")?.textContent,
    "1 already here is marked Do not contact in this file: only e-mail to them stops"
  );
  const heard = [...document.querySelectorAll("[role=status]")].map(e => e.textContent).join("");
  assert.match(
    heard,
    /^Everyone in this file is already here\. 1 already here is marked .* only e-mail to them stops\.$/
  );
});
