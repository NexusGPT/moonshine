/* The drawing of what flows where, in a connector's window: the service beside this app, each with its own logo.
   Invented data only. Run: node --test public/app/ui/settings/aside.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { openPage } from "../tests/open-page.ts";

await openPage({});
/* the page's own places stay where it expects them: its later drawings (timers of the page) look for them */
for (const id of ["app", "view", "toast"])
  if (!document.getElementById(id)) document.body.appendChild(Object.assign(document.createElement("div"), { id }));
const { asideOf } = await import("./aside.ts");
const { APPBRAND } = await import("../words.ts");

/** the window, as the kit leaves it when the screen is wide and tall enough for the drawing */
function drawn() {
  document.querySelector("[data-ck-veil]")?.remove();
  const veil = document.createElement("div");
  veil.setAttribute("data-ck-veil", "");
  veil.innerHTML = '<div class="ck-card"></div>';
  document.body.append(veil);
  Object.defineProperty(globalThis, "matchMedia", {
    value: () => ({ matches: true }),
    configurable: true,
    writable: true
  });
  const card = JSON.parse(
    JSON.stringify({
      kind: "people-search",
      name: "invented",
      label: "Invented service",
      state: "not connected",
      source: null,
      last4: null,
      can: [],
      logo: { box: "0 0 10 10", paths: [["currentColor", "M0 0h10v10z"]] }
    })
  );
  asideOf(card);
  return [...document.querySelectorAll(".st-node .st-lg")];
}

test("the service is drawn as every logo is, with its own colour and size, not as a letter", () => {
  const [service] = drawn();
  assert.equal(service.querySelector("svg")?.getAttribute("class"), "o01cx-logo");
});

test("this app is drawn as its mark or its own logo, not as the first letter of its name", () => {
  const [, app] = drawn();
  assert.equal(app.querySelector("[data-brand-mark]")?.getAttribute("data-brand-mark"), "24");
  assert.equal(app.textContent, "", "no letter");
  Object.assign(APPBRAND, { logo: "/their-logo.svg" });
  const [, own] = drawn();
  assert.equal(own.querySelector("img")?.getAttribute("src"), "/their-logo.svg");
  assert.equal(own.querySelector("[data-brand-mark]"), null);
});
