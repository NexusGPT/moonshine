/* Seam: the keyboard and the shared parts (public/app/_kit). The side panel is a dialog that keeps the focus, a day is picked with the
   keys of the calendar, and Z takes back what a message offers to take back. Invented data only: the sample agency.
   Run: run/jr.sh <copy> journeys/seams/keyboard.spec.ts */

import { test, expect, step } from "../lib/journey.ts";

test("keyboard: the panel holds the focus, the calendar takes the arrows, Z undoes", async ({ page, app, plant }) => {
  expect(typeof app.signIn, "keyboard: needs the runner part L3 (app.signIn)").toBe("function");
  await plant.doc("x.needs", [
    {
      need: "Invented planner",
      client: "Brivane Group",
      clientTeam: "Data platform",
      state: "searching",
      mine: true,
      i: 0
    }
  ]);
  await app.signIn(page, "R1");

  await step("keyboard#1", "Z takes back a pause while the message offers it", async () => {
    await page.goto("/app/ui/index.html?view=o01-needs");
    const card = page.locator("[data-s-need]").first();
    await card.getByRole("button", { name: /^Actions on / }).click();
    await page.getByRole("menuitem", { name: "Pause the searches" }).click();
    await expect(card, "keyboard: the need is paused").toContainText("Paused");
    await page.keyboard.press("z");
    await expect(card, "keyboard: Z took the pause back").not.toContainText("Paused");
  });

  await step(
    "keyboard#2",
    "the side panel is a dialog: Tab stays inside, Escape closes, the focus goes back",
    async () => {
      await page.goto("/app/ui/index.html?view=o01-team");
      const opener = page.locator("[data-tm-name]").first(),
        name = (await opener.innerText()).trim();
      await opener.focus();
      await page.keyboard.press("Enter");
      const panel = page.getByRole("dialog", { name });
      await expect(panel, "keyboard: the panel is a dialog named by the person").toBeVisible();
      await expect(panel).toHaveAttribute("aria-modal", "true");
      expect(
        await page.evaluate(() => !!document.querySelector("#side")?.closest("[inert]")),
        "keyboard: the menu behind is inert"
      ).toBe(true);
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press("Tab");
        expect(
          await page.evaluate(() => !!document.activeElement?.closest(".ms-panel")),
          `keyboard: Tab ${i + 1} stayed in the panel`
        ).toBe(true);
      }
      await page.evaluate(() => {
        const el = document.activeElement;
        if (el instanceof HTMLElement) el.blur();
      });
      await page.keyboard.press("Escape");
      await expect(panel, "keyboard: Escape closes it wherever the focus is").toHaveCount(0);
      await expect(opener, "keyboard: the focus is back on what opened it").toBeFocused();
      expect(await page.evaluate(() => !!document.querySelector("#side")?.closest("[inert]"))).toBe(false);
    }
  );

  await step("keyboard#3", "a day is picked with the arrows and Enter, and Tab stays in the calendar", async () => {
    await page.goto("/app/ui/index.html?view=o01-newneed");
    await page.locator('[data-s-pick="closes"]').focus();
    await page.keyboard.press("Enter");
    const calendar = page.getByRole("dialog", { name: "Closes" });
    await expect(calendar.locator("[data-first]"), "keyboard: the focus starts on today").toBeFocused();
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      expect(
        await page.evaluate(() => !!document.activeElement?.closest(".ms-date")),
        `keyboard: Tab ${i + 1} stayed in the calendar`
      ).toBe(true);
    }
    await calendar.locator("[data-first]").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("PageDown");
    const picked = await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? "");
    await page.keyboard.press("Enter");
    await expect(calendar, "keyboard: Enter picks the day and closes").toHaveCount(0);
    await expect(page.locator('[data-s-pick="closes"]')).toContainText(picked.split(" ")[0]);
    await expect(page.locator('[data-s-pick="closes"]')).toBeFocused();
  });
});
