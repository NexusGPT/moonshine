/* J29: Set the search of a new need.
   Written before the parts it needs exist: today it is red at J29#1 ("J29: expected: the other filters open").
   Invented data only: the client is from sample/invented-names.json; the brief file is made by the test.
   Sign-in (runner part L3) does not exist yet: as rule T4 says, the test opens the app as it is today.
   Locators come from the real Criteria step of New need (public/app/ui/screen-newneed.ts:504-545) and journeys/seed-drives/drive-newneed.mjs. */

import { test, expect, step } from "../lib/journey.ts";

/* L:start  locator table: name: [selector, view, source, flag, act]  (the probe reads it) */
const V = "o01-newneed";
const OPEN = ['[data-s-open="search"]']; // the window of the search, from its card on the page
const L = {
  homeNew: ["[data-s-new]", "o01-home", "home/home.tsx"],
  createNeed: [
    '[role="menuitem"][data-go="o01-newneed"]',
    "o01-home",
    "home/home.tsx",
    "after: Create new is clicked",
    "[data-s-new]"
  ],
  request: ["[data-s-req]", V, "newneed/parts.tsx", "after: the requests are open", ['[data-s-tab="crm"]']],
  boolText: ["[data-s-bool]", V, "search/window-ways.tsx", "after: the way Boolean is picked", OPEN],
  sayText: ["[data-s-sq]", V, "search/window-ways.tsx", "after: the way Description is picked", OPEN],
  sayFill: ["[data-s-read-fill]", V, "search/window-ways.tsx", "after: the way Description is picked", OPEN],
  addLocation: ["[data-s-ta]", V, "search/field.tsx", "after: the line Locations is pressed", OPEN]
};
/* L:end */
const sel = k => L[k][0];

// T14: an action waits inside an expect with the step's message, so a missing part shows that message, never a bare time-out.
const hit = async (loc, m, method, ...args) => {
  await (method === "setInputFiles" ? expect(loc, m).toBeAttached() : expect(loc, m).toBeVisible());
  await loc[method](...args);
};

test("J29: Set the search of a new need", async ({ page, app, ids, plant }) => {
  const [co, mobile, store, n1] = ids.take(4);
  await plant.doc("x.needs", [
    {
      uid: `need-${n1}`,
      need: "Data engineer",
      client: "Brivane Group",
      clientTeam: "Data platform",
      own: ["Ilse Marvent"],
      state: "searching",
      mine: true,
      found: 0,
      note: "invented record for journey J29"
    }
  ]);
  // a client no other journey plants: the journeys share one scratch database, and a second client of the same name gives two cards;
  // CRM ids are numbers, as the copy's reads ask (opportunity:<number>, company:<number>: server/app/crm-copy/read/requests.ts)
  await plant.rows("crm_company", [{ crm_id: String(co), name: "Quessmoor Labs", name_search: "quessmoor labs" }]);
  // open requests: state 5 "Open" (OPPORTUNITY_STATE of the CRM connector's codes; 1 is "GO", a won request)
  await plant.rows("crm_opportunity", [
    {
      crm_id: String(mobile),
      title: "Mobile developer",
      state: 5,
      company_id: String(co),
      description:
        "Mobile developer at Quessmoor Labs, based in Ghent. You write Kotlin for our apps. You speak Dutch and English."
    },
    { crm_id: String(store), title: "Store manager", state: 5, company_id: String(co), description: null }
  ]);
  // the copy of the CRM: three people who fit both words of the Mobile developer's search, and one who fits only one of them
  await plant.rows(
    "crm_person",
    ["developpeur mobile", "developpeur mobile", "developpeur mobile", "developpeur web"].map((job, i) => {
      const id = ids.next();
      return {
        id: `candidate:${id}`,
        kind: "candidate",
        crm_id: String(id),
        first_name: "Invented",
        last_name: `Person ${i}`,
        title: job,
        name_search: `invented person ${i} ${job}`
      };
    })
  );
  // two rules of contact, in the shape the Team screen saves and the server reads (server/app/rules/contact-rules.ts): a client list
  // saved with a client (a person at a client ruled out); a wait of 30 days (a person a colleague contacted in the last 30 days)
  await plant.doc("x.team", { rules: { wait: 30, cliEdited: true, clients: ["Quessmoor Labs"] } });
  const openSearch = (m: string) => hit(page.locator('[data-s-open="search"]'), m, "click");
  const win = () => page.getByRole("dialog").filter({ hasText: "Search criteria" });
  const way = (name: string, m: string) =>
    hit(win().getByRole("radio", { name }).or(win().getByRole("tab", { name })), m, "click");
  const done = (m: string) => hit(win().locator("[data-s-done]"), m, "click");
  const draftDoc = async () =>
    JSON.stringify(
      (await plant.sql("select value from app_state where key like 'own/%/ui.newneed'"))[0]?.value ?? null
    );
  /* a new need from a CRM request: the chip of the page opens the requests, and the request fills the client, the title and the text */
  const toJobDescription = async (request, m, text: string | null = null) => {
    await page.goto("/app/ui/index.html");
    await hit(page.locator(sel("homeNew")), m, "click");
    await hit(page.locator(sel("createNeed")), m, "click");
    await hit(page.locator('[data-s-tab="crm"]'), m, "click");
    await hit(page.locator(sel("request")).filter({ hasText: request }).first(), m, "click");
    await hit(page.locator("[data-s-done]"), m, "click");
    // the request is read from the CRM copy after the click: its text shows on the page
    if (text)
      await expect(page.locator("[data-s-jd]"), m + " (the job description of the request)").toHaveValue(
        new RegExp(text)
      );
  };
  // runner part L3: signed in as the cast account R1. Not called before the part exists, so the journey's planned red-first step stays the first failure today;
  // the assertion that asks for the part is the first line of step 2.
  if (typeof app.signIn === "function") await app.signIn(page, "R1");

  await step("J29#1", async () => {
    const m = "J29: expected: the other filters open";
    await toJobDescription("Mobile developer", m, "write Kotlin");
    await openSearch(m);
    for (const v of ["Ghent", "Dutch", "English"]) await expect(win(), m + " (" + v + ")").toContainText(v);
    for (const f of [
      "Titles",
      "Seniority",
      "Locations",
      "Skills",
      "Languages",
      "Keywords",
      "Past companies",
      "Degrees"
    ])
      await expect(win().getByText(f, { exact: true }).last(), m + " (" + f + " is a line)").toBeVisible();
    // who is always left out, in one line under the fields: the two planted rules of contact
    const rules = win().locator("[data-s-rules]");
    await expect(rules, m).toContainText("Always left out");
    // the copy of the CRM is counted beside the people search's count, in a line of its own
    await expect(win().locator("[data-s-count-crm]"), m + " (the CRM's own count)").toHaveText("3 in your CRM");
    await expect(rules.locator(".sw-tag"), m + " (short names, the rule in full in each tip)").toHaveText([
      "People at the client",
      "Contacted in 30 days"
    ]);
    await expect(rules.locator(".sw-tag").last(), m).toHaveAttribute(
      "data-tip",
      /a colleague contacted in the last 30 days/
    );
    // the groups of keywords: a group made optional stands under "Narrow with", one press requires it again, and it can be renamed
    await hit(win().locator('[data-s-grp="key"]'), m, "click");
    const keys = page.locator(".sw-pop [data-s-keygroups]");
    await expect(keys.locator("[data-kname]").first(), m + " (a group of the text)").toBeVisible();
    await expect(keys.locator("[data-kadd]").first(), m + " (it opens on the first group)").toBeFocused();
    const count = await keys.locator("[data-kname]").count(),
      offered = keys.locator("[data-knarrow] [data-kopen]"),
      before = await offered.count(); // the reading offers a group of its own where the server's rule of required groups says so
    await hit(keys.locator("[data-kopt]").first(), m, "click");
    await expect(keys.locator("[data-kname]"), m + " (no longer required)").toHaveCount(count - 1);
    await expect(offered, m + " (it stands under Narrow with)").toHaveCount(before + 1);
    await hit(offered.last(), m, "click");
    await expect(keys.locator("[data-kname]"), m + " (required again)").toHaveCount(count);
    await hit(keys.locator("[data-kname]").last(), m, "fill", "Android stack");
    await expect(keys.locator("[data-kname]").last(), m).toHaveValue("Android stack");
    await page.keyboard.press("Escape");
  });

  await step("J29#2", async () => {
    const m = "J29: expected: the Boolean view";
    await way("Boolean", m);
    await expect(page.locator(sel("boolText")), m).toBeVisible();
  });

  await step("J29#3", async () => {
    const m = "J29: expected: the Boolean text kept";
    await hit(page.locator(sel("boolText")), m, "fill", "Kotlin AND Jetpack");
    await way("Criteria", m);
    await way("Boolean", m);
    await expect(page.locator(sel("boolText")), m).toHaveValue(/Jetpack/);
    await done(m);
    await expect.poll(draftDoc, { message: m + " (the draft holds it)" }).toContain("Jetpack");
    await page.reload();
    await openSearch(m);
    await way("Boolean", m);
    await expect(page.locator(sel("boolText")), m + " (the reload check)").toHaveValue(/Jetpack/);
    await way("Criteria", m);
  });

  await step("J29#4", async () => {
    const m = "J29: expected: the search changed";
    await expect.poll(draftDoc, { message: m + " (Antwerp absent before)" }).not.toContain("Antwerp");
    await hit(win().getByText("Locations", { exact: true }), m, "click");
    await hit(page.locator(sel("addLocation")), m, "fill", "Antwerp");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    await expect(win(), m).toContainText("Antwerp");
    // a change in words shows what it would add with the new count; Discard changes nothing, Apply writes it
    const say = win().locator("[data-s-twq]"),
      diff = win().locator("[data-s-twd]"),
      places = win().locator('[data-s-grp="loc"]');
    await hit(say, m, "fill", "also Luxembourg");
    await say.press("Enter");
    await expect(diff, m).toContainText("Luxembourg");
    await expect(win().locator("[data-s-twn]"), m + " (the new count)").toBeVisible();
    await hit(win().locator("[data-s-twno]"), m, "click");
    await expect(places, m + " (discarded)").not.toContainText("Luxembourg");
    await say.press("Enter");
    await hit(win().locator("[data-s-twok]"), m, "click");
    await expect(places, m + " (applied)").toContainText("Luxembourg");
    await done(m);
    await expect.poll(draftDoc, { message: m + " (the draft holds both places)" }).toContain("Antwerp");
    await expect.poll(draftDoc, { message: m }).toContain("Ghent");
    await expect.poll(draftDoc, { message: m + " (the change in words)" }).toContain("Luxembourg");
  });

  await step("J29#5", async () => {
    const m = "J29: expected: the empty search with its three starts";
    await toJobDescription("Store manager", m); // the request with no job text
    await openSearch(m);
    for (const name of ["Criteria", "Describe", "Similar people", "Boolean"])
      await expect(win().getByText(name, { exact: true }), m + " (" + name + ")").toBeVisible();
    await expect(win(), m).toContainText("Add a title");
  });

  await step("J29#6", async () => {
    const m = "J29: expected: the search is replaced";
    await way("Describe", m);
    await expect(page.locator(sel("sayText")), m + " (a need where nobody wrote a sentence)").toHaveValue("");
    await hit(page.locator(sel("sayText")), m, "fill", "Store manager in Bruges with retail experience, speaks Dutch");
    // under the sentence, as it is typed: what it fills, before anything is pressed
    await expect(win().locator("[data-s-understood]"), m + " (what it understood)").toContainText("Bruges");
    // what is changed by hand stays when the sentence gets one more letter; the sentence only adds
    const places = win().locator('[data-s-understood] [data-s-grp="loc"]');
    await way("Criteria", m);
    await hit(win().locator('[data-s-grp="loc"]'), m, "click");
    await expect(page.locator(sel("addLocation")), m + " (typing goes into the field)").toBeFocused();
    await page.keyboard.type("Antwerp");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    await way("Describe", m);
    await page.locator(sel("sayText")).press("End");
    await page.locator(sel("sayText")).pressSequentially(" ok");
    await expect(places, m + " (the place added by hand)").toContainText("Antwerp");
    await expect(places, m).toContainText("Bruges");
    await hit(page.locator(sel("sayFill")), m, "click");
    for (const v of ["Store manager", "Bruges", "Dutch"]) await expect(win(), m + " (" + v + ")").toContainText(v);
  });

  await step("J29#7", async () => {
    const m = "J29: expected: the search is replaced";
    await done(m);
    await expect(page.locator('[data-s-card="search"]'), m).toContainText("Store manager");
    await expect.poll(draftDoc, { message: m + " (the draft holds Bruges)" }).toContain("Bruges");
    await page.reload();
    await expect(page.locator('[data-s-card="search"]'), m + " (the reload check)").toContainText("Store manager");
    /* this installation has no AI: what its sample answers fill in the fields is said to be a sample, and only then. The sentence holds
       words of the sample's own case, so the sample answers it with fields */
    const sentence = "Data engineer, client à Liège. Azure Data Factory + Databricks. FR courant.",
      said = win().getByText("Sample answer: no AI is connected"),
      say = win().locator("[data-s-twq]");
    await openSearch(m);
    await expect(say, m).toBeVisible();
    await expect(said, m + " (nothing read yet)").toHaveCount(0);
    await hit(say, m, "fill", sentence);
    await say.press("Enter");
    await expect(win().locator("[data-s-twd]"), m + " (the change in words)").toContainText("Liège");
    await expect(said, m + " (the change in words came from a sample)").toBeVisible();
    await hit(win().locator("[data-s-twno]"), m, "click");
    await expect(said, m + " (discarded)").toHaveCount(0);
    await way("Describe", m);
    await hit(page.locator(sel("sayText")), m, "fill", sentence);
    await expect(said, m + " (typing reads on this computer only)").toHaveCount(0);
    await hit(page.locator(sel("sayFill")), m, "click");
    await expect(said, m + " (the fields filled by Read with AI came from a sample)").toBeVisible();
  });
});
