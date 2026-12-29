/* Home before the first need (setup.tsx). Invented data only. Run: node --test public/app/ui/home/setup.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { emptyPage } from "../../../../scripts/lib/load-tsx.ts";
import { start as startCopy } from "../copy.ts";
import { readAnew, SETUP_URL } from "../read-ahead.ts";
import { shared } from "../shared.ts";
import { start as startStore } from "../store.ts";
import { start as startWords } from "../words.ts";

test("a member with no need yet is told that the CRM refused its key", async () => {
  const window = emptyPage();
  Object.assign(window, { matchMedia });
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  document.body.dataset.cur = "o01-home";
  history.replaceState(null, "", "/?nostore=1");
  for (const id of ["app", "toast"]) document.body.appendChild(Object.assign(document.createElement("div"), { id }));
  globalThis.fetch = async url =>
    Response.json(url === SETUP_URL ? { admin: false, copy: { state: "refused", people: 3, at: null } } : {});
  await readAnew(SETUP_URL);
  startWords();
  startStore();
  startCopy();
  Object.assign(shared, { O01: () => ({ real: true, needs: [] }), DATA: { people: [], criteria: [] } });
  const kit = await import("../../_kit/app.ts");
  kit.start();
  const { First } = await import("./setup.tsx");
  const page = document.body.appendChild(document.createElement("div"));
  await act(async () => {
    createRoot(page).render(createElement(First, { K: kit.APP }));
  });
  assert.match(
    page.querySelector("[data-hm-copy]")?.textContent ?? "",
    /refused the key.*An administrator connects it\./
  );
});
