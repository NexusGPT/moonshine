/* The view of a list, chosen as a person chooses it: from the dropdown of the page's head, or from the tabs where a list still
   has them. The search of a head is a button until it is pressed. */
import type { Page } from "@playwright/test";

export async function openView(page: Page, id: string, scope = "#view") {
  const pill = page.locator(`${scope} [data-mt-viewpill]`);
  await pill
    .or(page.locator(`${scope} [data-t-view]`))
    .first()
    .waitFor();
  if (await pill.count()) await pill.click();
  await page.locator(`[data-t-view="${id}"]`).first().click();
}

/** opens the menu of the views, to read what it offers */
export async function openViews(page: Page, scope = "#view") {
  await page.locator(`${scope} [data-mt-viewpill]`).click();
}

/** the search field of a list's head, opened when it is still a button */
export async function openSearch(page: Page, scope = "#view") {
  const button = page.locator(`${scope} [data-lb-search]`);
  await button
    .or(page.locator(`${scope} [data-t-q]`))
    .first()
    .waitFor({ state: "attached" });
  if (await button.isVisible()) await button.click();
  return page.locator(`${scope} [data-t-q]`);
}
