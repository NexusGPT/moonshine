/* J43: what the page of a client says of the people proposed to it, at the width of a phone (the filter at a laptop's): the figures, the list and its filter, and a
   person opened beside the list and closed by Back. Real mode; the CRM copy holds one invented client with one proposal of each outcome. */
import { expect, step, test } from "../lib/journey.ts";
import { partsOf } from "../lib/typed.ts";

const CLIENT = "Brivane Group"; // sample/invented-names.json
// the integers are the CRM connector's own (POSITIONING_STATE): idea, CF sent, QM, GO, declined by the client, declined by the candidate
const STATES = [0, 3, 4, 2, 1, 5];
const HOME = "/app/ui/index.html";

type Page = import("@playwright/test").Page;

test("J43: Client candidates", async ({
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
  const errs: string[] = [];
  page.on("pageerror", e => errs.push(e.message));
  const n = ids.next(),
    people = plant.roster().people.slice(0, STATES.length);
  await plant.resetPageDocs();
  await plant.clearClients([CLIENT]);
  await plant.rows("crm_company", [
    { crm_id: `${n}1`, name: CLIENT, state: 1, town: "Ghent", name_search: CLIENT.toLowerCase() }
  ]);
  await plant.rows("crm_opportunity", [
    { crm_id: `${n}2`, title: "Data engineer", state: 1, company_id: `${n}1`, active_positionings: STATES.length }
  ]);
  await plant.rows(
    "crm_person",
    people.map((p, i) => ({
      id: `candidate:${n}${i}`,
      kind: "candidate",
      crm_id: `${n}${i}`,
      first_name: p.firstName,
      last_name: p.lastName,
      title: "Invented title",
      name_search: `${p.firstName} ${p.lastName}`.toLowerCase()
    }))
  );
  await plant.rows(
    "crm_positioning",
    STATES.map((state, i) => ({
      crm_id: `${n}3${i}`,
      person_id: `candidate:${n}${i}`,
      opportunity_id: `${n}2`,
      state,
      ...(state === 1 ? { state_reason: 2 } : {}),
      crm_created_at: new Date(Date.UTC(2026, 10, 20 - i)).toISOString()
    }))
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, "R1");
  const view = page.locator("#view"),
    rows = view.locator("[data-cl-prop]"),
    side = page.locator(".pr-panel"),
    at = (name: string) => page.evaluate(k => new URLSearchParams(location.search).get(k), name);

  await step("J43#1", async () => {
    await page.goto(`${HOME}?view=o01-client&client=${encodeURIComponent(CLIENT)}`);
    await page.locator('[role=tab][data-cl2-tab="candidates"]').click();
    const m = "J43: expected: the figures say what the client answered";
    const figures = view.locator("[data-cl-funnel], .ms-figs").first();
    await expect(view, m).toContainText("1 of 4 sent to the client");
    await expect(view, m).toContainText("25%");
    await expect(figures).toBeVisible();
    await expect(rows, "J43: expected: everyone proposed is listed").toHaveCount(STATES.length);
    for (const kind of ["idea", "sent", "meeting", "go", "declined-client", "declined-person"])
      await expect(view.locator(`[data-cl-prop="${kind}"]`), `J43: expected: one proposal that is ${kind}`).toHaveCount(
        1
      );
    await expect(
      view.locator('[data-cl-prop="declined-client"]'),
      "J43: expected: the reason of a decline"
    ).toContainText("Skills");
  });

  await step("J43#2", async () => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await view.locator('[data-cl-which="go"]').click();
    await expect(rows, "J43: expected: a filter keeps the proposals of one outcome").toHaveCount(1);
    await expect(rows.first()).toHaveAttribute("data-cl-prop", "go");
    await view.locator('[data-cl-which="all"]').click();
    await expect(rows, "J43: expected: All brings them back").toHaveCount(STATES.length);
    await page.setViewportSize({ width: 390, height: 844 });
  });

  await step("J43#3", async () => {
    const m = "J43: expected: a person opens beside the list on a phone, and Back closes it";
    await rows.first().locator(".ms-open").click();
    await expect(side, m).toBeVisible();
    await page.goBack();
    await expect(side, m).toHaveCount(0);
    expect(await at("view"), "J43: expected: Back stays on the page of the client").toBe("o01-client");
    await expect(rows, "J43: expected: and on its list").toHaveCount(STATES.length);
    expect(errs, "J43: expected: no page error on the way").toEqual([]);
  });
  await plant.close();
});
