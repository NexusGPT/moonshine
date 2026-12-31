/* J45: the first save of the team's rules, from two tabs. Both tabs opened before anything was saved; the lead changes a daily limit in one,
   another person saves something else of the team in the other. The second save meets the first (409), and both changes stay. Real mode,
   invented people. The merge itself is tested in public/app/ui/store-merge.test.ts. */
import { expect, step, test } from "../lib/journey.ts";
import { partsOf } from "../lib/typed.ts";

type Page = import("@playwright/test").Page;
type Team = { rules: { lim: { inv: number } }; seq: number };
type Box = {
  moonshine: { AppStore: { get: (k: string) => Team; save: (k: string) => void; flush: () => Promise<void> } };
};

test("J45: The first rules of a team from two tabs", async ({ page, app }: { page: Page; app?: unknown }) => {
  const { signIn, plant } = partsOf(app);
  page.setDefaultTimeout(15_000);
  await plant.resetPageDocs();
  await signIn(page, "L1");
  const elsewhere = await page
    .context()
    .browser()
    ?.newContext({ baseURL: new URL(page.url()).origin });
  const other = await elsewhere?.newPage();
  if (!elsewhere || !other) throw new Error("J45: a second browser could not be opened");
  other.setDefaultTimeout(15_000);
  await signIn(other, "R2");
  const saved: string[] = [];
  other.on("response", r => {
    if (r.request().method() === "PUT" && r.url().includes("/state/x.team")) saved.push(String(r.status()));
  });

  await step("J45#1", async () => {
    expect(
      await plant.sql("select key from app_state where key = 'x.team'"),
      "J45: expected: nothing saved yet"
    ).toEqual([]);
    for (const p of [page, other]) {
      await p.goto("/app/ui/index.html?view=o01-team");
      await expect(p.locator("#view .scr")).toBeVisible();
      await p.waitForLoadState("networkidle");
    }
    await page.evaluate(() => {
      const s = (window as unknown as Box).moonshine.AppStore;
      s.get("x.team").rules.lim.inv = 30;
      s.save("x.team");
      return s.flush();
    });
    await expect
      .poll(async () => (await plant.sql("select 1 from app_state where key = 'x.team'")).length, {
        message: "J45: expected: the first save lands"
      })
      .toBe(1);
    await other.evaluate(() => {
      const s = (window as unknown as Box).moonshine.AppStore;
      s.get("x.team").seq = 7;
      s.save("x.team");
      return s.flush();
    });
  });

  await step("J45#2", async () => {
    await expect
      .poll(() => saved.join(" "), {
        message: "J45: expected: the second tab met the first save (409) and saved again (200)"
      })
      .toBe("409 200");
    const team = async () =>
      (await plant.sql("select value->'d' as d from app_state where key = 'x.team'"))[0].d as Team;
    await expect
      .poll(async () => [(await team()).rules.lim.inv, (await team()).seq], {
        message: "J45: expected: the limit of the first tab and the change of the second both stay"
      })
      .toEqual([30, 7]);
  });
  await elsewhere.close();
  await plant.close();
});
