/* J28: Start a need from a client, with that client already chosen. Invented data only. */
import { expect, step, test } from "../lib/journey.ts";
import { partsOf } from "../lib/typed.ts";

const CLIENT = "Kadenwyck Foods SA"; // sample/invented-names.json
const HOME = "/app/ui/index.html";

type Page = import("@playwright/test").Page;

test("J28: Start a need from a client", async ({
  page,
  app,
  ids
}: {
  page: Page;
  app?: unknown;
  ids: { next: () => number };
}) => {
  const { signIn, plant } = partsOf(app);
  page.setDefaultTimeout(15_000);
  const n = ids.next();
  await plant.resetPageDocs();
  await plant.clearClients([CLIENT]);
  await plant.rows("crm_company", [
    { crm_id: `${n}1`, name: CLIENT, state: 1, town: "Ghent", name_search: CLIENT.toLowerCase() }
  ]);
  await signIn(page, "R1");
  const view = page.locator("#view");

  await step("J28#1", async () => {
    const m = "J28: expected: the client is in the list";
    await page.goto(`${HOME}?view=o01-clients`);
    await expect(view.locator("tr[data-t-row]").filter({ hasText: CLIENT }), m).toHaveCount(1);
  });

  await step("J28#2", async () => {
    const m = "J28: expected: the page of the client offers New need";
    await view.locator("tr[data-t-row]").filter({ hasText: CLIENT }).locator(".ms-open").click();
    await page.locator("aside.cls-side [data-cls-page]").click();
    await expect(view.locator("[data-cl2-name]"), m).toHaveText(CLIENT);
    await expect(view.locator("[data-cl2-newneed]").first(), m).toBeVisible();
  });

  await step("J28#3", async () => {
    const m = "J28: expected: the client filled";
    await view.locator("[data-cl2-newneed]").first().click();
    await expect(
      page.locator('[data-s-client]:has(:checked), [data-s-pick="client"]').filter({ hasText: CLIENT }).first(),
      m
    ).toBeVisible();
  });
});
