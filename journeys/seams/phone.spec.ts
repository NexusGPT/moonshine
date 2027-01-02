/* Seam: a phone. Back closes what lies on top and nothing else (_kit/back-windows.ts), and a finger has 40 px to press on the shared
   controls (_kit/react/touch.css). Invented data only: the sample agency.
   Run: run/jr.sh <copy> journeys/seams/phone.spec.ts */

import type { Locator } from "@playwright/test";
import { expect, step, test } from "../lib/journey.ts";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

/** the height a finger has on the glass: how far from its middle a press still reaches the control. A phone draws the page larger
    (shell/phone-size.ts), so a pixel of the page is more than one of the screen */
const reach = (it: Locator) =>
  it.evaluate(el => {
    el.scrollIntoView({ block: "center" });
    const r = el.getBoundingClientRect(),
      x = r.left + Math.min(r.width / 2, 40),
      y = r.top + r.height / 2;
    const mine = (dy: number) => {
      const hit = document.elementFromPoint(x, y + dy);
      return !!hit && el.contains(hit);
    };
    let up = 0,
      down = 0;
    while (up < 24 && mine(-up - 1)) up++;
    while (down < 24 && mine(down + 1)) down++;
    return ((up + down + 1) * screen.width) / innerWidth;
  });

test("phone: Back closes a window or a menu, and a finger has room", async ({ page, app, plant }) => {
  expect(typeof app.signIn, "phone: needs the runner part L3 (app.signIn)").toBe("function");
  await plant.doc("x.needs", [{ need: "Invented role", client: "Invented client", state: "open", mine: true, i: 0 }]);
  await app.signIn(page, "R1");

  await step("phone#1", "Back closes a menu, then a window, and stays on the page", async () => {
    await page.goto("/app/ui/index.html?view=o01-home");
    await page.goto("/app/ui/index.html?view=o01-people");
    const open = page.locator("dialog[open]");
    await page.getByRole("button", { name: "Add a person" }).click();
    await expect(open, "phone: the window is open").toHaveCount(1);
    await page.goBack();
    await expect(open, "phone: Back closed the window").toHaveCount(0);
    await expect(page, "phone: Back stayed on the page").toHaveURL(/view=o01-people/);

    await page.locator("#view .ms-head").getByRole("button", { name: "More", exact: true }).click();
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    await page.goBack();
    await expect(menu, "phone: Back closed the menu").toBeHidden();
    await expect(page).toHaveURL(/view=o01-people/);
  });

  await step("phone#2", "a window closed by its cross leaves no step behind", async () => {
    await page.goto("/app/ui/index.html?view=o01-home");
    await page.goto("/app/ui/index.html?view=o01-people");
    await page.getByRole("button", { name: "Add a person" }).click();
    await page.locator("dialog[open]").getByRole("button", { name: "Close", exact: true }).click();
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    await page.waitForFunction(() => history.state?.over !== true);
    await page.goBack();
    await expect(page, "phone: one Back goes back a page").toHaveURL(/view=o01-home/);
  });

  await step("phone#3", "a button, a tab, a search field and a box to tick take 40 px", async () => {
    const takes = (what: string, it: Locator) =>
      expect.poll(() => reach(it), { message: `phone: ${what} takes a finger` }).toBeGreaterThanOrEqual(39);
    await page.goto("/app/ui/index.html?view=o01-people");
    await takes("a button", page.getByRole("button", { name: "Add a person" }));
    await takes("a box to tick", page.getByRole("checkbox").first());
    await page
      .locator("#view")
      .getByRole("button", { name: /^Search/ })
      .first()
      .click();
    await takes("the search field", page.locator(".mt-find > input").first());
    await page.goto("/app/ui/index.html?view=o01-need&tab=brief");
    await takes("a tab", page.getByRole("tab", { name: /^Brief/ }));
  });

  await step("phone#4", "typed words are asked for once, by Back, cross and Escape alike", async () => {
    for (const [view, opener, field] of [
      ["o01-people", "Add a person", "Name"],
      ["o01-clients", "New client", "Website or name"]
    ] as const) {
      await page.goto(`/app/ui/index.html?view=${view}`);
      const open = page.locator("dialog[open]"),
        ask = open.getByRole("alert");
      const type = async () => {
        await page.getByRole("button", { name: opener }).first().click();
        await open.getByRole("textbox", { name: field }).first().fill("Invented Person");
      };
      for (const [how, press] of [
        ["Back", () => page.goBack()],
        ["the cross", () => open.getByRole("button", { name: "Close", exact: true }).first().click()],
        ["Escape", () => page.keyboard.press("Escape")]
      ] as const) {
        await type();
        await press();
        await expect(ask, `phone: ${how} asks in ${opener}`).toContainText("lose what you typed");
        await expect(open, `phone: ${how} keeps ${opener} open`).toHaveCount(1);
        await press();
        await expect(open, `phone: ${how} again closes ${opener}`).toHaveCount(0);
      }
      await page.getByRole("button", { name: opener }).first().click();
      await page.goBack();
      await expect(open, `phone: ${opener} with nothing typed closes at once`).toHaveCount(0);
    }
  });
});

test("phone: what a search offers can be pressed", async ({ page, app }) => {
  await app.signIn(page, "R1");
  await step("phone#6", "the offers of a search stand whole under its field", async () => {
    await page.goto("/app/ui/index.html?view=o01-people");
    await page
      .locator("#view")
      .getByRole("button", { name: /^Search/ })
      .first()
      .click();
    await page.locator(".mt-find > input").first().pressSequentially("sql");
    const last = page.locator(".mt-offer button, .mt-offer [role=option]").last();
    /* seen where it stands: a press of the test would first scroll to it, which a person cannot */
    const seen = () =>
      last.evaluate(el => {
        const r = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
      });
    await expect.poll(seen, { message: "phone: the last offer is seen" }).toBe(true);
  });
});

test("phone: a hint is for a pointer that hovers", async ({ page, app }) => {
  await app.signIn(page, "R1");
  await step("phone#5", "no hint opens where a press leaves the pointer", async () => {
    await page.goto("/app/ui/index.html?view=o01-people");
    await page.locator("#view .ms-tcard .ms-open").first().click();
    const call = page.locator(".ms-panel").getByRole("button", { name: "Call" });
    await expect(call).toBeVisible();
    /* the press came as a mouse's and its pointer stays, now over a button with a hint */
    const at = await call.boundingBox();
    if (at) await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await page.waitForTimeout(600);
    await expect(page.locator("#atl-tip.on"), "phone: a hint is for a pointer that hovers").toHaveCount(0);
  });
});
