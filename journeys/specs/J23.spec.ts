/* J23: Reach a need, its replies and its people from the client on the Clients page.
   Invented data only: people from sample/roster.json, clients from sample/invented-names.json. */
import { expect, step, test } from "../lib/journey.ts";
import { partsOf } from "../lib/typed.ts";

const CLIENT = "Brivane Group";
const OTHER = "Ibervane NV";
const HOME = "/app/ui/index.html";

type Page = import("@playwright/test").Page;

test("J23: Reach a need from its client", async ({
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
  const n = ids.next(),
    people = plant.roster().people.slice(0, 6);
  await plant.resetPageDocs();
  await plant.clearClients([CLIENT, OTHER]);
  await plant.rows(
    "crm_company",
    [CLIENT, OTHER].map((name, i) => ({ crm_id: `${n}${i}`, name, state: 1, name_search: name.toLowerCase() }))
  );
  await plant.data({ invented: true, people: people.map(p => ({ id: p.id, name: p.name, headline: p.headline })) });
  const need = (i: number, title: string, client: string) => ({
    uid: `need-j23-${n}-${i}`,
    need: title,
    client,
    clientTeam: "Data platform",
    state: "running",
    mine: true,
    i,
    ...(i ? {} : { added: people.map(p => ({ id: p.id, s: 1 })) })
  });
  await plant.doc("x.needs", [
    need(0, "Data engineer", CLIENT),
    need(1, "Backend developer", CLIENT),
    need(2, "Product analyst", OTHER)
  ]);
  const conv = (p: { id: string }, at: number) => ({
    id: `j23-${p.id}`,
    p: at,
    ch: "li",
    need: 0,
    who: `id:${p.id}`,
    mode: "real"
  });
  const made = [conv(people[3], 3), conv(people[5], 5)];
  await plant.doc("x.inbox", {
    c: Object.fromEntries(
      made.map(m => [
        m.id,
        {
          unread: true,
          own: 0,
          status: "waiting",
          snooze: null,
          archived: false,
          need: 0,
          added: false,
          person: m.p,
          replies: []
        }
      ])
    ),
    made,
    note: "invented replies for journey J23"
  });
  await signIn(page, "R1");
  const view = page.locator("#view");
  const rows = view.locator("tr[data-t-row]");
  const needs = view.locator('[data-cl2-card="needs"]');
  const menuInbox = page.locator('.side .nav a.ni[data-go="o01-inbox"]');
  const title = view.locator(".nd .ms-head h1");

  await step("J23#1", async () => {
    const m = "J23: expected: the clients with their open needs";
    await page.goto(`${HOME}?view=o01-clients`);
    await expect(rows.filter({ hasText: CLIENT }), m).toContainText("Data engineer");
    await expect(rows.filter({ hasText: CLIENT }), m).toContainText("Backend developer");
    await expect(rows.filter({ hasText: OTHER }), m).toContainText("Product analyst");
    await expect(menuInbox.locator(".cnt"), `${m} (the menu counts the two replies that wait)`).toHaveText("2");
    await expect(page.locator(".side"), `${m} (the menu offers no chat assistant)`).not.toContainText(
      /assistant|chat/i
    );
  });

  await step("J23#2", async () => {
    const m = "J23: expected: the page of the client with its open needs";
    await rows.filter({ hasText: CLIENT }).locator(".ms-open").click();
    await page.locator("aside.cls-side [data-cls-page]").click(); // the client beside the list, then its page
    await expect(view.locator("[data-cl2-name]"), m).toHaveText(CLIENT);
    await expect(needs, m).toContainText("Data engineer");
    await expect(needs, m).toContainText("Backend developer");
    await expect(needs, m + " (not the other client's)").not.toContainText("Product analyst");
  });

  await step("J23#3", async () => {
    const m = "J23: expected: the need opens with its people";
    await needs.locator('[data-cl-need="Data engineer"]').click();
    await expect(view.locator(".nd .ms-head h1"), m).toContainText("Data engineer");
    await expect(view.locator('[data-tp="people"] [data-t-row]').first(), m).toBeVisible();
  });

  await step("J23#4", async () => {
    const m = "J23: expected: the replies of the client's needs, then the Inbox on the need";
    await page.goBack();
    const talks = view.locator('[data-cl2-card="conversations"]');
    await expect(talks, m).toContainText(people[3].name);
    await expect(talks, m).toContainText(people[5].name);
    await talks.locator("[data-cl-talk]").first().click();
    await expect(page.locator(".ib-t").filter({ hasText: "Data engineer" }), m).toBeVisible();
  });

  await step("J23#5", async () => {
    const m = "J23: expected: the search of the menu gives the need first, and Enter opens it";
    await page.locator(".side .sfield").click();
    await page.keyboard.type("Data engineer");
    const found = page.getByRole("option");
    await expect(found.first(), m).toContainText("Data engineer");
    await expect(page.getByRole("group", { name: "Needs" }), `${m} (under Needs)`).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(title, m).toContainText("Data engineer");
  });

  await step("J23#6", async () => {
    const m = "J23: expected: the closed menu keeps the count of replies, and stays closed after a reload";
    const app = page.locator("#app");
    await expect(app, m).not.toHaveClass(/\bcollapsed\b/);
    await page.locator('.side [data-act="collapse"]').click();
    await expect(app, m).toHaveClass(/\bcollapsed\b/);
    await expect(menuInbox, m).toHaveAttribute("aria-label", "Inbox, 2");
    await page.reload();
    await expect(menuInbox, m).toHaveAttribute("aria-label", "Inbox, 2");
    await expect(app, m).toHaveClass(/\bcollapsed\b/);
    const kept = async () => (await plant.sql("select value from app_state where key = 'x.ui'"))[0]?.value;
    await expect.poll(async () => JSON.stringify(await kept()), { message: m }).toContain('"sbCollapsed":true');
  });

  await step("J23#7", async () => {
    const m =
      "J23: expected: under 1200 px the menu starts closed, and opening it there leaves the person's choice as it was";
    const app = page.locator("#app");
    const kept = async () =>
      JSON.stringify((await plant.sql("select value from app_state where key = 'x.ui'"))[0]?.value);
    await page.locator('.side [data-act="collapse"]').click();
    await expect(app, m).not.toHaveClass(/\bcollapsed\b/);
    await expect.poll(kept, { message: m }).toContain('"sbCollapsed":false');
    const wide = page.viewportSize();
    await page.setViewportSize({ width: 1100, height: wide?.height ?? 800 });
    await expect(app, m).toHaveClass(/\bcollapsed\b/);
    await expect(page.locator('.side [data-act="collapse"]'), m).toHaveAttribute("aria-expanded", "false");
    await page.locator('.side [data-act="collapse"]').click();
    await expect(app, m).not.toHaveClass(/\bcollapsed\b/);
    await page.locator('.side [data-act="collapse"]').click();
    await expect(app, m).toHaveClass(/\bcollapsed\b/);
    expect(await kept(), `${m} (still open for wider windows)`).toContain('"sbCollapsed":false');
    await page.setViewportSize({ width: wide?.width ?? 1280, height: wide?.height ?? 800 });
    await expect(app, m).not.toHaveClass(/\bcollapsed\b/);
  });
});
