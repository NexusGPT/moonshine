/* Seam: the rings of focus and choice. After a press no control shows an outline or a ring, on any screen; after Tab the thing the
   keyboard stands on shows a soft mark, and the first press takes the mark away.
   Run: run/jr.sh <copy> journeys/seams/rings.spec.ts */

import type { Page } from "@playwright/test";
import { test, expect, step } from "../lib/journey.ts";

const VIEWS = [
  "o01-home",
  "o01-needs",
  "o01-need&tab=people",
  "o01-need&tab=brief",
  "o01-need&tab=searches",
  "o01-need&tab=assessment",
  "o01-need&tab=notes",
  "o01-newneed",
  "o01-search",
  "o01-searches",
  "o01-people",
  "o01-person&p=0",
  "o01-profile",
  "o01-criteria",
  "o01-sequences",
  "o01-sequences&state=open",
  "o01-inbox",
  "o01-inbox&state=thread",
  "o01-clients",
  "o01-connections",
  "o01-team",
  "o01-team&tab=rules"
];
const PRESSABLE = [
  "button",
  "a[href]",
  '[role="button"]',
  '[role="tab"]',
  '[role="switch"]',
  "input",
  "textarea",
  "select",
  "summary",
  "td[tabindex]",
  "th[tabindex]",
  "[tabindex]"
].join(",");

/** what rings the thing that has the focus, and the boxes it sits in: an outline, or a shadow that is a line round it */
function ringed() {
  const out: string[] = [],
    at = document.activeElement;
  for (let a = at, n = 0; a && a !== document.body && n < 4; a = a.parentElement, n++) {
    const s = getComputedStyle(a),
      focused = a.matches(":focus, :focus-within"),
      line = s.boxShadow
        .split(/,(?![^(]*\))/)
        .find(x => / 0px 0px 0px [1-9]/.test(x) && !/rgba\([^)]*, 0(\.0\d*)?\)/.test(x));
    const what = `${a.tagName.toLowerCase()}.${[...a.classList].filter(c => !/^x|astryx/.test(c)).join(".")}`;
    if (s.outlineStyle !== "none" && s.outlineWidth !== "0px" && !/, 0\)$/.test(s.outlineColor))
      out.push(`${what} outline ${s.outlineColor}`);
    if (line && focused && at instanceof HTMLElement && a instanceof HTMLElement) {
      const shown = getComputedStyle(a).boxShadow;
      /* a line that stays when the focus goes is the box's own edge, at rest as under the focus */
      a.style.transition = "none";
      at.blur();
      if (getComputedStyle(a).boxShadow !== shown) out.push(`${what} ring ${line.trim()}`);
      at.focus();
      a.style.transition = "";
    }
  }
  return out;
}

/** presses with the mouse the first controls of each kind on the page, and asks after each press what is ringed */
async function presses(page: Page, view: string, found: Set<string>) {
  const url = `/app/ui/index.html?view=${view}`;
  await page.goto(url);
  await expect(page.locator("#view .scr"), `rings: ${view} draws`).toBeVisible();
  await page.waitForTimeout(350);
  const kinds = await page.evaluate(sel => {
    const seen = new Map<string, number>();
    document.querySelectorAll(sel).forEach((el, i) => {
      const r = el.getBoundingClientRect(),
        kind = `${el.tagName} ${el.className} ${el.getAttribute("role")}`;
      if (r.width > 0 && r.height > 0 && !el.matches(":disabled") && !seen.has(kind)) seen.set(kind, i);
    });
    return [...seen.values()];
  }, PRESSABLE);
  for (const i of kinds) {
    const el = page.locator(PRESSABLE).nth(i);
    if (!(await el.isVisible())) continue;
    /* a control under another one is not pressed by a person either */
    const done = await el
      .click({ timeout: 700 })
      .then(() => true)
      .catch(() => false);
    if (!done) continue;
    await page.waitForTimeout(120);
    for (const line of await page.evaluate(ringed)) found.add(`${view}: ${line}`);
    if (page.url().endsWith(url) && !(await page.locator("dialog:modal, [role=menu]").count())) continue;
    await page.goto(url);
    await page.waitForTimeout(300);
  }
}

test("rings: none after a press, a soft mark after Tab", async ({ page, app }) => {
  test.setTimeout(900_000);
  expect(typeof app.signIn, "rings: needs the runner part L3 (app.signIn)").toBe("function");
  await app.signIn(page, "R1");

  await step("rings#1", "presses what can be pressed on every screen: nothing is ringed", async () => {
    const found = new Set<string>();
    for (const view of VIEWS) await presses(page, view, found);
    expect(found.size, `rings: ringed after a press\n${[...found].join("\n")}`).toBe(0);
  });

  await step("rings#2", "Tab shows the soft mark, the next press takes it away", async () => {
    await page.goto("/app/ui/index.html?view=o01-needs");
    await expect(page.locator("#view .scr")).toBeVisible();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(page.locator("html"), "rings: Tab leaves the mark").toHaveAttribute("data-keys", "");
    expect((await page.evaluate(ringed)).join(" "), "rings: the focus is shown").toContain("outline");
    await page.mouse.click(4, 4);
    await expect(page.locator("html")).not.toHaveAttribute("data-keys", "");
  });
});
