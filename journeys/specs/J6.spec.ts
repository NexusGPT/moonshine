/* J6: Create a need.
   Written before the parts it needs exist: today it is red at J6#1 ("J6: expected: New need opens").
   Invented data only: the client and its team are from sample/invented-names.json, the people from sample/roster.json.
   Sign-in (runner part L3) does not exist yet: as rule T4 says, the test opens the app as it is today.
   J6#6 needs runner part L7 (the app's clock and timer) and begins with the assertion that says so.
   Locators come from the real New need flow (public/app/ui/screen-newneed.ts, calib-dock.ts) and journeys/seed-drives/drive-newneed.mjs. */

import { test, expect, step } from "../lib/journey.ts";

/* L:start  locator table: name: [selector, view, source, flag, act]  (the probe reads it) */
const V = "o01-newneed";
const L = {
  homeNew: ["[data-s-new]", "o01-home", "home/home.tsx"],
  homeRecent: ["[data-hm-recent] [data-s-open]", "o01-home", "home/home.tsx"],
  createNeed: [
    '[role="menuitem"][data-go="o01-newneed"]',
    "o01-home",
    "home/home.tsx",
    "after: Create new is clicked",
    "[data-s-new]"
  ],
  createSeq: [
    '[role="menuitem"][data-go="o01-sequences"]',
    "o01-home",
    "home/home.tsx",
    "after: Create new is clicked",
    "[data-s-new]"
  ],
  clientCard: ["[data-s-client]", V, "newneed/start.tsx", "after: the client window is open"],
  team: ["[data-s-team]", V, "newneed/start.tsx", "after: a client is picked"],
  request: ["[data-s-req]", V, "newneed/parts.tsx", "after: the client window is open"],
  jdText: ["[data-s-jd]", V, "newneed/jobtext.tsx"],
  jdTabs: ["[data-s-tab]", V, "newneed/jobtext.tsx", "while the text is empty"],
  title: ["[data-s-title]", V, "newneed/newneed.tsx"],
  calCard: ['[data-cal-card="single"]', "o01-need&tab=assessment", "calib/review.tsx", "one person at a time"],
  runTile: ["[data-s-run]", V, "newneed/schedule.tsx", "after: the schedule window is open"],
  daySat: ['[data-s-day="6"]', V, "newneed/schedule.tsx", "after: the run repeats"],
  time12: ['[data-s-tset="12:00"]', V, "newneed/schedule.tsx", "after: the run repeats"],
  needTitle: [".nd .ms-head h1", "o01-need&tab=people", "drive-need.mjs:79"],
  funnelStep: ["[data-s-funnel] [data-s-step]", "o01-need&tab=people", "drive-need.mjs:42"],
  row: ['[data-tp="people"] [data-t-row]', "o01-need&tab=people", "drive-need.mjs:20"]
};
/* L:end */
const sel = k => L[k][0];

// T14: an action waits inside an expect with the step's message, so a missing part shows that message, never a bare time-out.
const hit = async (loc, m, method, ...args) => {
  await (method === "setInputFiles" ? expect(loc, m).toBeAttached() : expect(loc, m).toBeVisible());
  await loc[method](...args);
};

test("J6: Create a need", async ({ page, app, ids, plant }) => {
  const people = plant.roster().people;
  const [n1, n2, n3, oppA, oppB, co, ct] = ids.take(7);
  const mk = (id, title, client, team) => ({
    uid: `need-${id}`,
    need: title,
    client,
    clientTeam: team,
    own: ["Ilse Marvent"],
    state: "searching",
    mine: true,
    found: 0,
    note: "invented record for journey J6"
  });
  // the team Payments of Sorrelune Systems and its weights live where the page reads a team's weights: the criteria of the team's newest need (plant.criteria)
  const pay = [
    ["p1", "Data pipelines", 40],
    ["p2", "Cloud platforms", 40],
    ["p3", "Mentoring", 20]
  ].map(([id, name, w]) => ({
    id,
    name,
    must: false,
    w,
    def: `${name} (invented definition)`,
    assess: [`Read ${name} (invented rule)`],
    keys: []
  }));
  // the team's intrinsics live where the page writes them: x.spec._mine (public/app/ui/screen-criteria.ts saveSpec, an intrinsic saved for the team).
  // plant.criteria writes x.spec whole (the planted criteria under _add): _mine goes in through a need's spec, so one x.spec holds both
  const mine = {
    _mine: [
      {
        id: "u1",
        mine: true,
        name: "Learns fast",
        ic: "sparkles",
        def: "Picks up a new tool or field in weeks (invented definition).",
        assess: ["Read how fast the person took up a new field (invented rule)"],
        keys: []
      }
    ]
  };
  await plant.doc(
    "x.needs",
    await plant.criteria([
      mk(n1, "Data engineer", "Brivane Group", "Data platform"),
      mk(n2, "Backend developer", "Brivane Group", "Platform"),
      { ...mk(n3, "Payments analyst", "Sorrelune Systems", "Payments"), crit: pay, spec: mine }
    ])
  );
  await plant.doc("x.model", {
    teams: [
      {
        client: "Sorrelune Systems",
        team: "Payments",
        weights: { "Data pipelines": 40, "Cloud platforms": 40, "Mentoring": 20 }
      }
    ]
  });
  // the tests share one database: the rows of this client another test planted go first, so one card shows
  await plant.clearClients(["Sorrelune Systems"]);
  await plant.rows("crm_company", [
    { crm_id: String(co), name: "Sorrelune Systems", name_search: "sorrelune systems" }
  ]);
  // the team of a request is the department of its contact (server/app/crm-copy/read/open-requests.ts)
  await plant.rows("crm_contact", [
    {
      crm_id: String(ct),
      company_id: String(co),
      first_name: "Saskia",
      last_name: "Ondervel",
      role: "Invented hiring manager",
      department: "Payments",
      state: 1
    }
  ]);
  // the job text holds 6 of the 8 fields: no place, no languages
  const jobText =
    "Platform engineer at Sorrelune Systems. Team: Payments. Python in production, 5 years of experience, a degree in engineering. Start in April, contract for one year, 4 days a week.";
  // an open request: state 5 "Open" (0 and 5 are the open states of the CRM connector's codes; 1 is not open)
  // the newest request comes first in the list (the copy sorts by the date the CRM received it): Platform engineer is the newer one
  await plant.rows("crm_opportunity", [
    // state 5: an open request of the CRM (OPEN_OPPORTUNITY_STATES, 0 and 5, of src/contracts/crm-connector.ts)
    {
      crm_id: String(oppA),
      title: "Platform engineer",
      state: 5,
      crm_created_at: "2026-12-08T09:00:00Z",
      company_id: String(co),
      contact_id: String(ct),
      description: jobText
    },
    {
      crm_id: String(oppB),
      title: "Support engineer",
      state: 5,
      crm_created_at: "2026-12-01T09:00:00Z",
      company_id: String(co),
      contact_id: String(ct),
      description: "Support engineer at Sorrelune Systems."
    }
  ]);
  const needsStored = async () => (await plant.sql("select value from app_state where key = 'x.needs'"))[0]?.value;
  const listLen = d => (Array.isArray(d) ? d : Array.isArray(d?.d) ? d.d : []).length;
  const weightsTotal = async () =>
    (
      await page
        .getByRole("dialog")
        .getByRole("slider")
        .evaluateAll(els => els.map(e => Number(e.getAttribute("aria-valuenow"))))
    ).reduce((a, b) => a + b, 0);
  // the first 5 people of a list of rows, each as "<name> <score>": the name of the row (without a "New" mark) and the number of its score ring.
  // The done step and the need page draw different rows (the need page adds its columns): the person and the score are what both show.
  const firstFive = async k =>
    page.locator(sel(k)).evaluateAll(rows =>
      rows.slice(0, 5).map(r => {
        const b = r.querySelector(".t b, .ms-open, [data-s-name]"),
          ring = r.querySelector(".ring b");
        const name = b?.matches(".ms-open, [data-s-name]")
          ? b.textContent.trim()
          : b
            ? [...b.childNodes]
                .filter(x => x.nodeType === 3)
                .map(x => x.textContent)
                .join("")
                .trim()
            : "";
        return `${name} ${ring ? ring.textContent.trim() : "no score"}`;
      })
    );
  let seven: string[] = [];

  // runner part L3: signed in as the cast account R1. Not called before the part exists, so the journey's planned red-first step stays the first failure today;
  // the assertion that asks for the part is the first line of step 2.
  if (typeof app.signIn === "function") await app.signIn(page, "R1");

  // The New need screen is one page: its windows hold what the six steps held. A door is opened by its button and closed by Done.
  const door = async name => {
    const by =
      name === "client" ? '[data-s-pick="client"]' : name === "sched" ? "[data-s-sched]" : `[data-s-open="${name}"]`;
    await page.locator(by).click();
  };
  const done = async () => {
    await page.locator("[data-s-done]").last().click();
    await expect(page.locator("[data-s-done]")).toHaveCount(0);
  };

  await step("J6#1", async () => {
    const m = "J6: expected: New need opens";
    await page.goto("/app/ui/index.html"); // Home is the first screen
    await expect(page.locator(sel("homeRecent")).filter({ hasText: "Data engineer" }).first(), m).toBeVisible(); // N1 under "Recent needs"
    await expect(page.locator("[data-s-title]"), m + " (absent before the pick)").toHaveCount(0);
    await hit(page.locator(sel("homeNew")), m, "click");
    await expect(page.locator(sel("createNeed")), m).toContainText("Need");
    await expect(page.locator(sel("createSeq")), m).toContainText("Sequence");
    await hit(page.locator(sel("createNeed")), m, "click");
    await expect(page.locator("[data-s-title]"), m).toBeVisible();
    // the ways to start the text, beside typing or pasting it (no past need holds a text here)
    for (const t of ["A request", "A file", "An example"])
      await expect(page.locator(sel("jdTabs")).filter({ hasText: t }), m + " (way " + t + ")").toHaveCount(1);
    await door("client");
    await expect(page.locator(sel("clientCard")).filter({ hasText: "Sorrelune Systems" }), m).toBeVisible(); // the planted client card
  });

  await step("J6#2", async () => {
    expect(
      typeof app.signIn,
      "J6#2: needs the runner part L3: a page signed in as a cast account (app.signIn(page, account))"
    ).toBe("function");
    const m = 'J6: expected: the values stay in the flow until "Launch"';
    await expect(page.locator("[data-s-pool]"), m + " (a need for no client)").toBeVisible();
    await page.locator("[data-s-pool]").click();
    await expect(page.locator("[data-s-pool]").getByRole("radio"), m).toBeChecked();
    await expect(page.locator("#view"), m).toContainText("pool of consultants");
    await hit(page.locator(sel("clientCard")).filter({ hasText: "Sorrelune Systems" }), m, "click");
    await expect(page.locator(sel("team")).filter({ hasText: "Payments" }), m).toBeVisible();
    await expect(page.locator("#view"), m).toContainText(
      /Weights of the Payments team|Weights of Sorrelune Systems|Weights of the team/
    );
    const req = page.locator(sel("request")).filter({ hasText: "Platform engineer" }).first();
    await expect(req, m).toBeVisible();
    await expect(page.locator(sel("request")).filter({ hasText: "Support engineer" }), m).toHaveCount(1);
    await req.click();
    await expect(req.getByRole("radio"), m + " (Platform engineer picked)").toBeChecked();
    await done();
    await page.reload();
    await door("client");
    await expect(req.getByRole("radio"), m + " (the pick is kept after a reload)").toBeChecked();
    await done();
    await expect
      .poll(async () => listLen(await needsStored()), {
        message: m + " (x.needs still holds 3 needs: nothing saved before Launch)"
      })
      .toBe(3);
  });

  await step("J6#3", async () => {
    const m = "J6: expected: what the text says is found";
    await hit(page.locator(sel("jdText")), m, "fill", `${jobText} Based in Ghent. You speak Dutch and English.`);
    await hit(page.locator(sel("title")), m, "fill", "Platform engineer, Payments");
    for (const t of ["Ghent", "Dutch", "English"])
      await expect(page.locator("[data-s-found]"), m + " (" + t + ")").toContainText(t);
    await expect(page.locator("[data-s-hl] mark"), m + " (the place and the languages marked found)").not.toHaveCount(
      0
    );
    await expect(page.locator(sel("title")), m).toHaveValue("Platform engineer, Payments");
    await expect(page.getByText("Sample answer: no AI is connected"), m + " (no AI at typing time)").toHaveCount(0);
    // the text is read on request here: the search starts from it, and what a run can cost is said from that search
    await hit(page.locator("[data-s-read]"), m, "click");
    await expect(page.locator("[data-s-said]"), m).not.toContainText("Reading");
    await expect(page.locator(sel("title")), m + " (kept after the reading)").toHaveValue(
      "Platform engineer, Payments"
    );
  });

  await step("J6#4", async () => {
    const m = "J6: expected: the weights still total 100";
    await door("assess");
    const sheet = page.getByRole("dialog").filter({ hasText: "Assessment criteria" });
    await expect(sheet, m + " (the reading says it is a sample)").toContainText("Sample answer: no AI is connected");
    // Canned answers describe a different job. Choose the criteria as a recruiter would.
    await expect(sheet.getByRole("slider")).toHaveCount(0);
    for (const [group, text] of [
      ["important", "Project delivery"],
      ["nice", "Mentoring colleagues"]
    ]) {
      await sheet.locator(`[data-as-group="${group}"] button`).click();
      await page.keyboard.type(text);
      await page.keyboard.press("Enter");
      await page.locator("[data-cr-save]").click();
    }
    await sheet.locator('[data-as-group="ask"] button').click();
    await page.locator("[data-s-name]").fill("Notice period");
    await page.locator("[data-s-name]").press("Enter");
    await page.locator("[data-s-name]").blur();
    await expect(sheet, m).toContainText("Ask on a call");
    await expect(sheet.locator("[data-s-line]").filter({ hasText: "Notice period" }), m).toHaveCount(1);
    await expect(sheet.getByRole("slider"), m).toHaveCount(2);
    expect(await weightsTotal(), m).toBe(100);
    const first = sheet.getByRole("slider").first(),
      was = await first.getAttribute("aria-valuenow");
    await first.focus();
    for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowDown");
    await expect(first, m).not.toHaveAttribute("aria-valuenow", was ?? "");
    expect(await weightsTotal(), m).toBe(100);
    await hit(page.locator("[data-as-more]"), m, "click"); // the window's menu
    await hit(page.locator("[data-s-addwin]"), m, "click"); // the intrinsic from the library window
    await hit(page.locator('[data-cr-win] [data-libadd]:has-text("Learns fast")'), m, "click");
    if (await page.locator("[data-cr-close]").count()) await page.locator("[data-cr-close]").click();
    await expect(sheet.locator("[data-s-line]").filter({ hasText: "Learns fast" }), m).toHaveCount(1);
    await done();
    await door("search");
    const search = page.getByRole("dialog").filter({ hasText: "Search criteria" });
    for (const t of [/people search/i, /^CRM$/]) await expect(search.getByText(t).first(), m).toBeVisible();
    await expect(search.getByText("Belgium"), m + " (absent before)").toHaveCount(0);
    await search.getByText("Locations", { exact: true }).click();
    await page.locator("[data-s-ta]").fill("Belgium");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Escape");
    await expect(search.getByText("Belgium").first(), m).toBeVisible();
    await done();
  });

  await step("J6#5", async () => {
    // runner part L7 (the app's clock and timer): the tiles follow the app's clock
    expect(
      typeof app.clock?.runJob,
      "J6#5: needs the runner part L7: run a scheduled job now and set the app's clock (app.clock.runJob, app.clock.set)"
    ).toBe("function");
    expect(
      typeof app.clock?.set,
      "J6#5: needs the runner part L7: run a scheduled job now and set the app's clock (app.clock.runJob, app.clock.set)"
    ).toBe("function");
    const m = "J6: expected: the tiles of the next runs change";
    // six tiles show: seen on a weekend, the Saturday added is the seventh run, so the page stands on a Wednesday
    const wednesday = new Date();
    wednesday.setDate(wednesday.getDate() - ((wednesday.getDay() + 4) % 7));
    await app.clock?.set(wednesday.toISOString());
    await door("sched");
    // a new need searches once: repeating is a choice
    await expect(page.locator(sel("daySat")), m + " (it runs once before)").toHaveCount(0);
    await hit(page.locator("[data-s-rep]"), m, "click");
    // the first tile is the run of today, whatever day today is
    const tiles = page.locator(`${sel("runTile")}:not([data-s-run="0"])`);
    await expect(tiles.filter({ hasText: /Saturday/ }), m + " (no Saturday tile before)").toHaveCount(0);
    await hit(page.locator(sel("daySat")), m, "click");
    await hit(page.locator(sel("time12")), m, "click");
    await expect(tiles.filter({ hasText: /Saturday/ }).first(), m).toBeVisible();
    // the next runs are at 12:00; the first tile is the first run, set for "now" when the need is created
    await expect(tiles.filter({ hasNotText: "12:00" }), m).toHaveCount(0);
    await expect(tiles.filter({ hasText: "12:00" }).first(), m).toBeVisible();
    // what one run may take, and so cost, is set before it is made
    const most = page.getByLabel("The most people one run takes");
    await expect(most, m + " (at most 100 before)").toHaveValue("100");
    await most.fill("8");
    await most.press("Tab");
    await expect(page.locator("[data-s-price]"), m + " (the cost follows the limit)").toContainText(
      "10 people match. A run takes the first 8: 8 credits."
    );
    await app.clock?.set(null);
    await done();
  });

  await step("J6#6", async () => {
    const m = "J6: expected: the need exists and its page opens";
    await expect.poll(async () => listLen(await needsStored()), { message: m + " (3 needs before Launch)" }).toBe(3);
    await hit(page.locator("[data-s-launch]"), m, "click");
    await expect(page.locator(sel("needTitle")), m).toContainText("Platform engineer, Payments");
    // each read of what "Launch" saved is repeated until it holds (expect.poll): the page's store writes a moment after the change
    await expect.poll(async () => listLen(await needsStored()), { message: m + " (a 4th need in x.needs)" }).toBe(4);
    const doc = await needsStored();
    const mine = (Array.isArray(doc) ? doc : doc.d).find(n => /Platform engineer, Payments/.test(JSON.stringify(n)));
    expect(mine, m + " (the new need is stored)").toBeTruthy();
    for (const t of ["Sorrelune Systems", "Payments", "Belgium"]) expect(JSON.stringify(mine), m).toContain(t);
    // the need keeps its criteria by id (n.cr.ids), each criterion whole in x.spec (the page's own writer; plant.criteria says the same shape)
    await expect
      .poll(
        async () => {
          const spec = (await plant.sql("select value from app_state where key = 'x.spec'"))[0]?.value;
          const crits = Object.values((spec && spec.d) || spec || {})
            .filter(Array.isArray)
            .flat();
          return ((mine.cr && mine.cr.ids) || []).map(id => (crits.find(c => c && c.id === id) || {}).name);
        },
        { message: m + " (the intrinsic Learns fast is a criterion of the new need)" }
      )
      .toContain("Learns fast");
    await expect
      .poll(
        async () => JSON.stringify((await plant.sql("select value from app_state where key = 'x.searches'"))[0]?.value),
        { message: m + " (the search: Saturday 12:00)" }
      )
      .toMatch(/\bSat\b[^]*12:00|12:00[^]*\bSat\b/);
    // the schedule the server runs it by, and what each run asks: words alone never run
    const stored = (await plant.sql("select value from app_state where key = 'x.searches'"))[0]?.value,
      search = (Array.isArray(stored) ? stored : stored.d).find(x => /Platform engineer, Payments/.test(x.name));
    expect(search.f, m + " (the search holds its schedule)").toMatchObject({ at: "12:00" });
    expect([...(search.f.days || []), ...(search.f.only || [])], m + " (Saturday)").toContain(5);
    expect(search.ask, m + " (the search holds what its scheduled runs ask)").toBeTruthy();
    expect(search.max, m + " (and the most they take)").toBe(8);
    // the first search of the people search writes one run document; the CRM writes none (it is read from the CRM copy, server/app/schedule/searches.ts)
    await expect
      .poll(
        async () =>
          (await plant.sql("select key from app_state where key ~ '^@server/people-run\\.[a-z0-9-]+$'")).length,
        { message: m + " (one run of the people search, not two)" }
      )
      .toBe(1);
    const [run] = await plant.sql("select value from app_state where key ~ '^@server/people-run\\.[a-z0-9-]+$'");
    expect((run.value.d ?? run.value).max, m + " (the first run takes no more than was set)").toBe(8);
    // the first run is read in the page: its people stand on the need once it has answered
    await expect(page.locator(sel("row")).first(), m + " (the first people)").toBeVisible({ timeout: 30000 });
    await page.evaluate(() => window.moonshine.AppStore.flush());
    // the search shows the people it found: creating the need confirmed its criteria
    const found = await page.context().newPage();
    await found.goto(new URL("?view=o01-searches", page.url()).href);
    await found.locator("#view [data-sx-item]").filter({ hasText: "Platform engineer, Payments" }).click();
    await expect(
      found.locator("#view [data-sx-card] [data-t-row]").first(),
      m + " (the search shows its people)"
    ).toBeVisible();
    await expect(found.locator("#view [data-c-run]"), m + " (and does not ask to be run again)").toHaveCount(0);
    await found.close();
  });

  await step("J6#7", async () => {
    // signed J6.5: review people individually, keep both rejections on reload and undo the last decision. Calibration stands on the need's page
    const m = "J6: expected: the review is kept, and the last one can be taken back";
    await page.reload();
    await expect(page.locator(sel("needTitle")), m).toContainText("Platform engineer, Payments");
    await expect(page.locator(sel("row")).first(), m).toBeVisible();
    await expect(page.locator(sel("row")), m + " (the first people)").not.toHaveCount(0);
    seven = await firstFive("row");
    expect(seven.length, m + " (the first 5 people)").toBe(5);
    for (const t of seven)
      expect(t, m + " (each of the first 5 by name; no AI is connected, so no score)").toMatch(/^\S.* no score$/);
    // Calibration opens from the need's Assessment tab; it starts with two people side by side, one at a time is a press away
    const calibrate = async () => {
      await page.getByRole("tab", { name: /^Assessment/ }).click();
      await page.getByRole("button", { name: "Calibrate", exact: true }).first().click();
      await page.locator("[data-cd-menu]").click();
      await page.locator("[data-one]").click();
      await expect(page.locator(sel("calCard")), m).toHaveCount(1);
    };
    await calibrate();
    const card = page.locator(sel("calCard"));
    const first = await card.locator("h2").first().innerText();
    for (let i = 0; i < 2; i++) {
      await page.locator('[data-review="no"]').click();
      await page.locator("[data-reason]").first().click();
      await page.locator('[data-review="save"]').click();
      if (!i) await expect(card.locator("h2").first(), m).not.toHaveText(first);
    }
    await page.evaluate(() => window.moonshine.AppStore.flush());
    await page.reload();
    await calibrate();
    await expect(page.locator("[data-review-count]"), m).toContainText("2 of");
    await page.locator('[data-review="summary"]').click();
    await expect(page.locator("[data-crv-record]"), m).toHaveCount(2);
    await expect(page.locator("[data-crv-record]").filter({ hasText: "No" }), m).toHaveCount(2);
    await page.locator('[data-review="undo"]').click();
    await expect(page.locator("[data-review-count]"), m).toContainText("1 of");
    await page.evaluate(() => window.moonshine.AppStore.flush());
    const doc = await needsStored();
    const mine = (Array.isArray(doc) ? doc : doc.d).find(n => /Platform engineer, Payments/.test(JSON.stringify(n)));
    expect(
      mine.reviews.map(r => r.verdict),
      m + " (one rejection is kept)"
    ).toEqual(["no"]);
  });

  await step("J6#8", async () => {
    const m = "J6: expected: the ranking of the new need";
    await page.goto("/app/ui/index.html?view=o01-need");
    await expect(page.locator(sel("needTitle")), m).toContainText("Platform engineer, Payments");
    await expect(page.locator(sel("funnelStep")), m + " (the six stage names of the settings, Q9)").toHaveCount(6);
    await expect(page.locator('[data-tp="people"] table'), m + " (ONE table)").toHaveCount(1);
    await expect(page.locator(sel("row")).first(), m).toBeVisible();
    expect(await firstFive("row"), m + " (the first five equal the five of J6#7)").toEqual(seven);

    await page.evaluate(() => window.moonshine.AppStore.flush());
    const [first, second] = ids.take(2);
    const twins = [first, second].map(id => mk(id, "Pool analyst", "No client", ""));
    const stored = await needsStored();
    await plant.doc("x.needs", [...(stored.d ?? stored), twins[0]]);
    await page.reload();
    /* the pool's needs are opened from the Needs list: the menu holds no tree of clients any more */
    const rows = page.locator("#view [data-s-need]").filter({ hasText: "Pool analyst" });
    const openPool = async at => {
      await page.locator('.side .nav a.ni[data-go="o01-needs"]').click();
      await at(rows).click();
    };
    await openPool(r => r.first());
    const selected = () => page.evaluate(() => window.moonshine.O01X?.open?.uid);
    const notes = page.getByRole("tab", { name: /^Notes/ });
    const firstNote = page.locator("[data-s-note]").filter({ hasText: "First pool only" });
    await notes.click();
    await page.locator("[data-s-notein]").fill("First pool only");
    await page.locator("[data-s-noteadd]").click();
    await expect(firstNote.first()).toBeVisible();
    await page.evaluate(() => window.moonshine.AppStore.flush());

    // Restore a legacy selection after a second role with the same title appears.
    await plant.doc("x.needs", [...(stored.d ?? stored), ...twins]);
    await page.addInitScript(() => {
      if (sessionStorage.getItem("legacy-restored")) return;
      localStorage.setItem("app.openNeed", "No client|Pool analyst");
      sessionStorage.setItem("legacy-restored", "1");
    });
    await page.reload();
    await expect.poll(selected).toBe(twins[0].uid);
    await expect(firstNote.first()).toBeVisible();
    await openPool(r => r.last());
    await expect(rows).toHaveCount(0);
    await expect.poll(selected).toBe(twins[1].uid);
    await page.reload();
    await expect.poll(selected).toBe(twins[1].uid);
    const note = page.locator("[data-s-note]").filter({ hasText: "Second pool only" });
    await notes.click();
    await expect(firstNote).toHaveCount(0);
    await page.locator("[data-s-notein]").fill("Second pool only");
    await page.locator("[data-s-noteadd]").click();
    await expect(note.first()).toBeVisible();
    await page.evaluate(() => window.moonshine.AppStore.flush());
    await openPool(r => r.first());
    await expect.poll(selected).toBe(twins[0].uid);
    await notes.click();
    await expect(note).toHaveCount(0);
    await expect(firstNote.first()).toBeVisible();
    await openPool(r => r.last());
    await notes.click();
    await page.evaluate(() => window.moonshine.AppStore.flush());
    await plant.doc("x.needs", [...(stored.d ?? stored), twins[1], twins[0]]);
    await page.reload();
    await expect.poll(selected).toBe(twins[1].uid);
    await expect(note.first()).toBeVisible();
    await expect(firstNote).toHaveCount(0);
    await openPool(r => r.last());
    await notes.click();
    await expect(firstNote.first()).toBeVisible();
    await expect(note).toHaveCount(0);
  });
});
