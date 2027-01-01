/* J7: From the needs list to one need and its people table.
   Written before the parts it needs exist: today it is red at J7#1 ("J7: expected: the Needs list opens").
   Invented data only: people come from sample/roster.json (P01 to P10 in its order), clients from sample/invented-names.json.
   Sign-in (runner part L3) does not exist yet: as the plan's rule T4 says, the test opens the app as it is today.
   Locators come from the real screens (source in the comment of each); the seed click test journeys/seed-drives/drive-need.mjs proves most of them. */

import { expect, step, test } from "../lib/journey.ts";

/* L:start  locator table: name: [selector, view, source, flag]  (the probe reads it) */
const STAGES = ["Sourced", "Selected", "Contacted", "Replied", "Interviewed", "Submitted"]; // the six steps of the need's funnel, as the screens draw them (public/app/ui/screen-need.ts line 76)
const L = {
  navHome: ['.side .nav a[data-go="o01-home"]', "o01-home", "drive-need.mjs:34"],
  openNeeds: ["text=Open needs", "o01-home", "home/home.tsx"],
  recentRow: ["[data-hm-needs] [data-s-open]", "o01-home", "home/needs-tile.tsx"],
  allNeeds: ["[data-hm-all]", "o01-home", "home/home.tsx"],
  needCard: ["[data-s-need]", "o01-needs", "drive-need.mjs:36"],
  cardBars: ["[data-s-need] .o01nl-wk i", "o01-needs", "needs/cover.tsx"],
  needTitle: [".nd .ms-head h1", "o01-need&tab=people", "drive-need.mjs:79"],
  funnelStep: ["[data-s-funnel] [data-s-step]", "o01-need&tab=people", "drive-need.mjs:42"],
  stepContacted: ['[data-s-step="2"]', "o01-need&tab=people", "drive-need.mjs:43"],
  row: ['[data-tp="people"] [data-t-row]', "o01-need&tab=people", "drive-need.mjs:20"],
  head: ['[data-tp="people"] thead th', "o01-need&tab=people", "drive-need.mjs:23"],
  statusCell: ['[data-tp="people"] [data-t-row] [data-t-menu^="st:"]', "o01-need&tab=people", "drive-need.mjs:21"],
  sheetOpen: ["[data-s-open]", "o01-need&tab=people", "drive-need.mjs:60"],
  sheetCols: [
    ".nd-three > div",
    "o01-need&tab=people",
    "drive-need.mjs:60",
    "after: the sheet opens on the click of [data-s-open]",
    "[data-s-open]"
  ],
  personName: ['[data-tp="people"] [data-t-row] .ms-open', "o01-need&tab=people", "drive-need.mjs:62"],
  panel: [
    "aside.pp-side",
    "o01-need&tab=people",
    "drive-need.mjs:62",
    "after: a click on a person's name",
    '[data-tp="people"] [data-t-row] >> nth=2 >> .ms-open'
  ],
  panelPage: [
    "aside.pp-side [data-ms-place]",
    "o01-need&tab=people",
    "drive-need.mjs:62",
    "after: a click on a person's name",
    '[data-tp="people"] [data-t-row] >> nth=2 >> .ms-open'
  ],
  panelNext: [
    'aside.pp-side [data-ms-walk="1"]',
    "o01-need&tab=people",
    "drive-need.mjs:64",
    "after: a click on a person's name",
    '[data-tp="people"] [data-t-row] >> nth=2 >> .ms-open'
  ],
  panelName: [
    "aside.pp-side [data-pf-who]",
    "o01-need&tab=people",
    "drive-need.mjs:63",
    "after: a click on a person's name",
    '[data-tp="people"] [data-t-row] >> nth=2 >> .ms-open'
  ],
  statusEdit: [
    `[data-t-cedit="status"][data-v="${STAGES[2]}"]`,
    "o01-need&tab=people",
    "drive-need.mjs:106",
    "after: a click on a status cell",
    '[data-tp="people"] [data-t-row] >> nth=0 >> [data-t-menu^="st:"]'
  ],
  funnelNum: ["[data-s-step] .num", "o01-need&tab=people", "drive-need.mjs:107"]
};
/* L:end */
const sel = k => L[k][0];

// T14: an action waits inside an expect with the step's message, so a missing part shows that message, never a bare time-out.
const hit = async (loc, m, method, ...args) => {
  await (method === "setInputFiles" ? expect(loc, m).toBeAttached() : expect(loc, m).toBeVisible());
  await loc[method](...args);
};

test("J7: From the needs list to one need and its people table", async ({ page, app, ids, plant }) => {
  const people = plant.roster().people; // P01 to P10 are the roster's people in order
  const [n1, n2, n3] = ids.take(3);
  // the real need record (screen-need.ts:118 NEED_KEYS): need, client, clientTeam, closes, own, state, mine;
  // own: the recruiters as the card draws them, a face { n: name, i: initials } (public/app/_kit/app.ts:183)
  const need = (id, title, client, team, found, extra = {}) => ({
    uid: `need-${id}`,
    need: title,
    client,
    clientTeam: team,
    own: [{ n: "Ilse Marvent", i: "IM" }],
    closes: "2027-03-31",
    state: "searching",
    mine: true,
    found,
    note: "invented record for journey J7",
    ...extra
  });
  // N1 holds P01 to P10, each with the step stored with the add (screen-need.ts:410-412, a.s: 0 Sourced, 1 Selected, 2 Contacted):
  // P03, P04 and P06 at Contacted, P02 and P05 at Selected, the five others at Sourced
  const STEP_OF = [0, 1, 2, 2, 1, 2, 0, 0, 0, 0];
  // the need's criterion, kept as the page's writer keeps it (plant.criteria): the table draws one column per criterion (signed J7.4)
  // its must-have and its three scored criteria with their weights (the sheet of J7#6 shows them)
  const crit = [
    {
      id: "c1",
      name: "Python in production",
      must: true,
      def: "Python in production (invented definition)",
      assess: ["Read Python in production (invented rule)"],
      keys: []
    },
    ...[
      ["c2", "Data pipelines", 50],
      ["c3", "Cloud platforms", 30],
      ["c4", "Mentoring", 20]
    ].map(([id, name, w]) => ({
      id,
      name,
      must: false,
      w,
      def: `${name} (invented definition)`,
      assess: [`Read ${name} (invented rule)`],
      keys: []
    }))
  ];
  await plant.doc(
    "x.needs",
    await plant.criteria([
      need(n1, "Data engineer", "Brivane Group", "Data platform", 10, {
        added: people.slice(0, 10).map((p, i) => ({ id: p.id, s: STEP_OF[i] })),
        crit
      }),
      need(n2, "Backend developer", "Brivane Group", "Platform", 3),
      need(n3, "Product analyst", "Ibervane NV", "Analytics", 4)
    ])
  );
  await plant.data({
    invented: true,
    people: people
      .slice(0, 10)
      .map(p => ({ id: p.id, name: p.name, headline: p.headline, email: p.email, stage: "Sourced" }))
  });
  // the search as the page's writer stores it: need is the place of the need in x.needs, sched the schedule's words, way and text its sentence
  await plant.doc("x.searches", [
    {
      name: "Data engineer in Ghent",
      way: "sentence",
      text: "Data engineer in Ghent",
      need: 0,
      sched: "Weekly, Monday 09:00",
      src: "people search",
      ic: "search",
      found: 0,
      fresh: 0,
      state: "Running"
    }
  ]);
  // status home: the people document `data`, the person's marks per need ("o01st"); never the table pipeline_entry
  const stepHome = async p => {
    const d = (await plant.sql("select value from app_state where key = 'data'"))[0]?.value;
    const find = o => {
      if (o && typeof o === "object") {
        if (o.id === p.id) return o;
        for (const v of Object.values(o)) {
          const r = find(v);
          if (r) return r;
        }
      }
      return null;
    };
    const person = find(d);
    return person ? Object.values(person.o01st ?? {}).filter(Number.isFinite) : [];
  };
  const rows = () => page.locator(sel("row"));
  const card = () => page.locator(sel("needCard")).filter({ hasText: "Data engineer" }).first();

  // runner part L3: signed in as the cast account R1. Not called before the part exists, so the journey's planned red-first step stays the first failure today;
  // the assertion that asks for the part is the first line of step 2.
  if (typeof app.signIn === "function") await app.signIn(page, "R1");

  await step("J7#1", async () => {
    const m = "J7: expected: the Needs list opens";
    await page.goto("/app/ui/index.html");
    await expect(page.locator(sel("openNeeds")).first(), m).toBeVisible();
    await expect(page.locator(sel("recentRow")).filter({ hasText: "Data engineer" }).first(), m).toBeVisible(); // N1 under recent needs
    await expect(page.locator(sel("needCard")), m + " (the list is absent before the click)").toHaveCount(0);
    await hit(page.locator(sel("allNeeds")), m, "click");
    await expect(card(), m).toBeVisible();
    await expect(card(), m).toContainText("Brivane Group");
  });

  await step("J7#2", async () => {
    expect(
      typeof app.signIn,
      "J7#2: needs the runner part L3: a page signed in as a cast account (app.signIn(page, account))"
    ).toBe("function");
    const m = "J7: expected: the Need page opens";
    for (const t of ["Brivane Group", "Data platform", "days left"]) await expect(card(), m).toContainText(t);
    // the drawn card says three figures: who waits for a review (the first step), who replied, who was sent to the client
    const atStep = (ok: (v: number) => boolean) => STEP_OF.filter(ok).length;
    for (const [n, name] of [
      [atStep(v => v === 0), "To review"],
      [atStep(v => v >= 3), STAGES[3]],
      [atStep(v => v >= 5), STAGES[5]]
    ])
      await expect(card(), m + " (" + name + ")").toContainText(new RegExp(`(?<!\\d)${n}\\s*${name}`));
    // eight weeks as small bars of new people; the planted adds carry no day, so none is new this week
    await expect(card().locator(".o01nl-wk i"), m + " (the bars of the card)").toHaveCount(8);
    await expect(card(), m).toContainText("No new people");
    await expect(
      card()
        .getByLabel(/Ilse Marvent/)
        .first(),
      m + " (the recruiter Ilse Marvent)"
    ).toBeVisible();
    await expect(page.locator(sel("needTitle")), m + " (the page is not open before the click)").toHaveCount(0);
    await hit(card(), m, "click");
    await expect(page.locator(sel("needTitle")), m).toBeVisible();
  });

  await step("J7#3", async () => {
    // a reading step: the arrival of the click of J7#2, read before any other click
    const m = "J7: expected: the page of the need";
    await expect(page.locator(sel("needTitle")), m).toContainText("Data engineer");
    // the people at each step are counted in the funnel over the list: everybody who reached it
    for (const i of [0, 1, 2])
      await expect(page.locator(`[data-s-step="${i}"] .num`).first(), m + " (step " + STAGES[i] + ")").toHaveText(
        String(STEP_OF.filter(v => v >= i).length)
      );
    await expect(page.locator("aside.pp-side"), m + " (no side panel)").toHaveCount(0);
  });

  await step("J7#4", async () => {
    const m = "J7: expected: the ranking";
    await expect(page.locator(sel("head")).first(), m).toBeVisible();
    const heads = (await page.locator(sel("head")).allInnerTexts()).map(t => t.replace(/\s+/g, " ").trim());
    for (const h of ["Name", "Stage", "Job", "Score", "Last activity"])
      expect(
        heads.some(x => x.startsWith(h)),
        m + " (column " + h + ")"
      ).toBe(true);
    // the list opens on those; the others wait in the Columns menu
    await hit(page.locator("[data-mt-columns]"), m, "click");
    for (const c of ["company", "exp", "edu", "lang", "skills", "seq", "crm", "owner", "source", "added"])
      await expect(page.locator(`[data-mt-switch="${c}"]`), m + " (column " + c + " in the menu)").toHaveCount(1);
    await page.keyboard.press("Escape");
    expect(
      heads.some(x => /Python in production/.test(x)),
      m + " (a column per criterion)"
    ).toBe(true);
    await expect(rows(), m).toHaveCount(10);
    await expect(rows().first(), m).toContainText(people[0].name); // P01 first
    await expect(rows().last(), m).toContainText(people[9].name); // P10 last
    // compare: the funnel's Contacted count (3) equals the rows whose status is Contacted
    await expect(
      page.locator(sel("statusCell")).filter({ hasText: "Contacted" }),
      m + " (funnel 3 and rows must agree)"
    ).toHaveCount(3);
    await expect(page.locator(sel("stepContacted")).locator(".num").first(), m).toHaveText("3");
  });

  await step("J7#5", async () => {
    const m = "J7: expected: the whole table again";
    await expect(rows(), m + " (10 rows before)").toHaveCount(10);
    await hit(page.locator(sel("stepContacted")), m, "click");
    await expect(rows(), m + " (3 rows after the first click)").toHaveCount(3);
    for (const i of [2, 3, 5]) await expect(rows().filter({ hasText: people[i].name }), m).toHaveCount(1);
    await hit(page.locator(sel("stepContacted")), m, "click");
    await expect(rows(), m).toHaveCount(10);
  });

  await step("J7#6", async () => {
    const m = "J7: expected: the criteria of the need, on their own part";
    await hit(page.getByRole("tab", { name: /^Assessment/ }), m, "click");
    for (const c of ["Data pipelines", "Cloud platforms", "Mentoring"])
      await expect(page.locator('[data-tp="assessment"]'), m).toContainText(c);
    await hit(page.getByRole("tab", { name: /^People/ }), m, "click");
    await expect(rows(), m).toHaveCount(10);
  });

  await step("J7#7", async () => {
    const m = "J7: expected: the fourth person, then the table";
    await expect(page.locator(sel("panel")), m + " (no panel before the click)").toHaveCount(0);
    await hit(rows().nth(2).locator(".ms-open"), m, "click");
    await expect(page.locator(sel("panel")), m).toBeVisible();
    await expect(page.locator(sel("panelName")), m).toHaveText(people[2].name);
    await expect(page.locator(sel("panelPage")), m).toHaveText("3 of 10");
    await hit(page.locator(sel("panelNext")), m, "click");
    await expect(page.locator(sel("panelName")), m).toHaveText(people[3].name);
    await expect(page.locator(sel("panelPage")), m).toHaveText("4 of 10");
    await page.keyboard.press("Escape");
    await expect(page.locator(sel("panel")), m).toHaveCount(0);
    await expect(rows(), m).toHaveCount(10);
  });

  await step("J7#8", async () => {
    const m = "J7: expected: the funnel counts follow";
    const first = rows().first();
    await expect(first, m).toContainText(people[0].name);
    await expect(page.locator(sel("stepContacted")).locator(".num").first(), m + " (Contacted 3 before)").toHaveText(
      "3"
    );
    await hit(first.locator('[data-t-menu^="st:"]'), m, "click");
    await hit(page.locator(sel("statusEdit")), m, "click");
    // each step counts the people who reached it (as the card of J7#2): P01 moved to Contacted gives Contacted 4 and Selected 6
    const after = STEP_OF.map((v, i) => (i === 0 ? 2 : v)),
      reachedAfter = k => String(after.filter(v => v >= k).length);
    const counts = async () => {
      await expect(page.locator(sel("stepContacted")).locator(".num").first(), m).toHaveText(reachedAfter(2));
      await expect(page.locator('[data-s-step="1"] .num').first(), m).toHaveText(reachedAfter(1)); // Selected
    };
    await counts();
    await page.reload();
    await counts(); // the reload check
    // compare: N1's card on the Needs list shows the same counts
    await hit(page.locator('.side .nav a[data-go="o01-needs"]'), m, "click");
    await expect(card(), m).toContainText(/(?<!\d)4\s*To review/); // one person fewer waits for a review
    await expect
      .poll(() => stepHome(people[0]), {
        message: m + " (status home: the people document holds P01 at Contacted, step 2)"
      })
      .toContain(2); // the page's store writes a moment after the change: read until it has
  });
});
