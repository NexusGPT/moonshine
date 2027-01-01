/* The ways through the app that several journeys take. A screen that moves a control is followed here, in one line. */
import type { Page } from "@playwright/test";

/** the menu's Needs page, then a press on the card of the need: it opens on its People tab */
export async function openNeed(page: Page, name: string, tab?: "brief" | "people" | "searches" | "notes") {
  await page.locator('.side .nav a[data-go="o01-needs"]').click();
  await page.locator("[data-s-need]").filter({ hasText: name }).first().click();
  if (tab) await openNeedTab(page, tab);
}

/** a tab of the need that is open */
export const openNeedTab = (page: Page, tab: "brief" | "people" | "searches" | "notes") =>
  page.locator(`#view [role="tab"][data-s-tab="${tab}"]`).click();

/** the set-up rows: in the page on an installation with no need, else behind the Connections button of Home */
export async function openSetup(page: Page) {
  if (!(await page.locator("[data-setup]").count())) await page.locator("[data-hm-connections]").click();
}

/** the Activity of a person, "Answer" pressed where the reply is not open yet, and a draft asked for */
export async function draftReply(page: Page) {
  await page.locator('[data-pn-tab="activity"]').first().click();
  const answer = page.locator("[data-pf-answer]"),
    write = page.locator("[data-pf-write]");
  await answer.or(write).first().waitFor();
  if (await answer.count()) await answer.click();
  await write.click();
}
