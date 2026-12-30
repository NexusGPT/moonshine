/* The done step of a new need says saved only when the write succeeded. Invented data only.
   Run: node --test public/app/ui/newneed/done-save.test.ts */
import "../../../../scripts/lib/load-tsx.ts";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { emptyPage } from "../../../../scripts/lib/load-tsx.ts";
import { start as startStore } from "../store.ts";
import { start as startWords } from "../words.ts";

const SIGNED_OUT = "You are signed out, so your last change is not saved. Sign in to save it.";
const LUCIDE = readFileSync(new URL("../../_vendor/lucide.min.js", import.meta.url), "utf8");

test("the done step warns when the write failed, and becomes saved when an offline retry succeeds", async () => {
  const window = emptyPage();
  Object.assign(window, { matchMedia });
  window.eval(LUCIDE);
  window.lucide = globalThis.lucide;
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  document.body.dataset.cur = "o01-newneed";
  history.replaceState(null, "", "/?nostore=1");
  for (const id of ["app", "toast"]) document.body.appendChild(Object.assign(document.createElement("div"), { id }));
  startWords();
  startStore();
  const kit = await import("../../_kit/app.ts");
  kit.start();
  const { S } = await import("./state.ts");
  const { Done } = await import("./done.tsx");
  const X = Object.assign(Object.create(null), { open: null, real: false });
  const page = document.body.appendChild(document.createElement("div"));
  const root = createRoot(page);
  try {
    S.saving = true;
    S.saveFail = null;
    await act(async () => {
      root.render(createElement(Done, { K: kit.APP, X }));
    });
    assert.match(page.textContent ?? "", /Saving the need/);
    S.saving = false;
    S.saveFail = { ok: false, reason: "signed-out", line: SIGNED_OUT };
    await act(async () => {
      root.render(createElement(Done, { K: kit.APP, X }));
    });
    assert.match(page.querySelector("h2")?.textContent ?? "", /The need is not saved/);
    assert.match(page.textContent ?? "", new RegExp(SIGNED_OUT.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.ok(page.querySelector("[data-s-signin]"), "Sign in is on the done step");
    assert.doesNotMatch(page.textContent ?? "", /The need is created/);
    assert.doesNotMatch(page.textContent ?? "", /Saved in /);
    const failedIcon = page.querySelector(".nn-made svg")?.innerHTML ?? "";
    S.saveFail = { ok: false, reason: "refused", line: "Not saved: this document is written by the server only." };
    await act(async () => {
      root.render(createElement(Done, { K: kit.APP, X }));
    });
    assert.equal(
      page.querySelector(".nn-made svg")?.innerHTML ?? "",
      failedIcon,
      "every failed write uses the same warning icon"
    );
    S.saveFail = null;
    await act(async () => {
      root.render(createElement(Done, { K: kit.APP, X }));
    });
    const savedIcon = page.querySelector(".nn-made svg")?.innerHTML ?? "";
    assert.ok(failedIcon, "the failed step still draws an icon");
    assert.notEqual(failedIcon, savedIcon, "a failed write does not keep the saved check mark");

    const store = await import("../store.ts");
    let up = false;
    store.AppStore.online = () => up;
    store.AppStore.error = () => (up ? null : "the save answered 500");
    store.AppStore.refused = () => "";
    store.AppStore.flush = async () => (up ? { ok: true } : { ok: false, reason: "offline", line: "Not saved yet." });
    X.open = { need: "Quay planner 500" };
    S.created = true;
    S.saveFail = { ok: false, reason: "offline", line: "Not saved yet. Moonshine tries again." };
    await act(async () => {
      root.render(createElement(Done, { K: kit.APP, X }));
    });
    assert.match(page.querySelector("h2")?.textContent ?? "", /The need is not saved/);
    assert.equal(page.querySelector("[data-s-open]")?.getAttribute("aria-disabled"), "true");
    up = true;
    await act(async () => {
      await new Promise(r => setTimeout(r, 500));
      root.render(createElement(Done, { K: kit.APP, X }));
    });
    assert.match(page.querySelector("h2")?.textContent ?? "", /The need is created/);
    assert.match(page.textContent ?? "", /Saved in /);
    assert.notEqual(page.querySelector("[data-s-open]")?.getAttribute("aria-disabled"), "true");
    assert.match(document.getElementById("toast")?.textContent ?? "", /Quay planner 500 created and saved/);

    let lost = false;
    store.AppStore.online = () => false;
    store.AppStore.error = () => (lost ? "the save answered 401" : "the save answered 500");
    store.AppStore.refused = () => "";
    store.AppStore.flush = async () =>
      lost
        ? { ok: false, reason: "signed-out", line: SIGNED_OUT }
        : { ok: false, reason: "offline", line: "Not saved yet. Moonshine tries again." };
    const toast = document.getElementById("toast");
    if (toast) toast.textContent = "";
    S.saveFail = { ok: false, reason: "offline", line: "Not saved yet. Moonshine tries again." };
    await act(async () => {
      root.render(createElement(Done, { K: kit.APP, X }));
    });
    lost = true;
    await act(async () => {
      await new Promise(r => setTimeout(r, 500));
      root.render(createElement(Done, { K: kit.APP, X }));
    });
    assert.match(page.querySelector("h2")?.textContent ?? "", /The need is not saved/);
    assert.match(page.textContent ?? "", new RegExp(SIGNED_OUT.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.ok(page.querySelector("[data-s-signin]"), "Sign in is on the done step after a retry 401");
    assert.doesNotMatch(page.textContent ?? "", /Not saved yet/);
    assert.equal(document.getElementById("toast")?.textContent ?? "", "");
  } finally {
    root.unmount();
  }
});
