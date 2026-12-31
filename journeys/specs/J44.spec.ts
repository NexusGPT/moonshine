/* J44: two people write on the same need at the same time. Each one adds a note while the page of the other has not seen it yet: after
   a reload both notes are there, for both of them. Real mode, an invented need, two recruiters (R1 and R2) in two browsers. */
import { expect, step, test } from "../lib/journey.ts";
import { partsOf } from "../lib/typed.ts";

const CLIENT = "Brivane Group"; // sample/invented-names.json
const NEED = "Invented role one";
const HOME = "/app/ui/index.html";
const [FIRST, SECOND] = [
  "The client prefers Ghent (invented note, first)",
  "Start in March at the earliest (invented note, second)"
];

type Page = import("@playwright/test").Page;

test("J44: Two people write on one need", async ({ page, app }: { page: Page; app?: unknown }) => {
  const { signIn, plant } = partsOf(app);
  page.setDefaultTimeout(15_000);
  await plant.resetPageDocs();
  await plant.clearClients([CLIENT]);
  await plant.doc("x.needs", [{ id: 1440001, need: NEED, client: CLIENT, people: [], invented: true }]);
  await signIn(page, "R1");
  const elsewhere = await page
    .context()
    .browser()
    ?.newContext({ baseURL: new URL(page.url()).origin });
  const other = await elsewhere?.newPage();
  if (!elsewhere || !other) throw new Error("J44: a second browser could not be opened");
  other.setDefaultTimeout(15_000);
  await signIn(other, "R2");
  /* the link of the need, as the page of its client gives it */
  await page.goto(`${HOME}?view=o01-client&client=${encodeURIComponent(CLIENT)}`);
  await page.locator("#view").getByRole("button", { name: NEED }).click();
  await expect(page.locator("#view h1"), "J44: expected: the need opens from its client").toContainText(NEED);
  await expect.poll(() => new URL(page.url()).searchParams.get("need")).toBeTruthy();
  const address = page
    .url()
    .replace(/([?&])tab=[^&]*/, "$1tab=notes")
    .replace(/$/, page.url().includes("tab=") ? "" : "&tab=notes");
  const notes = (p: Page) => p.locator("[data-s-note]");
  const write = async (p: Page, text: string) => {
    await p.locator("[data-s-notein]").fill(text);
    await p.locator("[data-s-noteadd]").click();
    await expect(notes(p).filter({ hasText: text }), "J44: expected: the note appears for its writer").toHaveCount(1);
    await p.evaluate(() => window.moonshine.AppStore.flush());
  };

  await step("J44#1", async () => {
    for (const p of [page, other]) {
      await p.goto(address);
      await expect(p.locator("[data-s-notein]"), "J44: expected: the notes of the need open").toBeVisible();
    }
    await write(page, FIRST);
    /* the second person's page has not read the first note: it writes on what it knew */
    await expect(notes(other), "J44: expected: the second page has not seen the first note yet").toHaveCount(0);
    await write(other, SECOND);
  });

  await step("J44#2", async () => {
    for (const p of [page, other]) {
      await p.goto(address);
      await expect(notes(p), "J44: expected: both notes are kept, for both people").toHaveCount(2);
      await expect(notes(p).filter({ hasText: FIRST }), "J44: expected: the first note stays").toHaveCount(1);
      await expect(notes(p).filter({ hasText: SECOND }), "J44: expected: the second note stays").toHaveCount(1);
    }
  });
  await elsewhere.close();
  await plant.close();
});
