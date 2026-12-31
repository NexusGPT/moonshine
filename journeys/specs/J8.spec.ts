/* J8: Work the people table my way.
   Written before the parts it needs exist: today it is red at J8#1 ("J8: expected: the table with the new columns").
   Invented data only: people from sample/roster.json (P01 to P10 in its order), clients from sample/invented-names.json.
   Sign-in (runner part L3) does not exist yet: as rule T4 says, the test opens the app as it is today.
   Locators come from the real table (public/app/ui/screen-table.ts, screen-need.ts) and the seed click test journeys/seed-drives/drive-need.mjs. */

import { openSearch } from "../lib/views.ts";
import { test, expect, step } from "../lib/journey.ts";

/* L:start  locator table: name: [selector, view, source, flag, act]  (the probe reads it) */
const STAGES = ["Sourced", "Selected", "Contacted", "Replied", "Interviewed", "Submitted"]; // the six steps of the need's funnel, as the screens draw them (public/app/ui/screen-need.ts line 76)
const V = "o01-need&tab=people";
const NEEDS = "o01-needs";
const L = {
  needsList: ["[data-hm-all]", "o01-home", "home/home.tsx"],
  needCard: ["[data-s-need]", NEEDS, "drive-need.mjs:36"],
  colsButton: ["[data-mt-columns]", V, "table/grid.tsx"],
  head: ['[data-tp="people"] thead th', V, "drive-need.mjs:23"],
  scroller: ["[data-t-scroll]", V, "drive-need.mjs:47"],
  row: ['[data-tp="people"] [data-t-row]', V, "drive-need.mjs:20"],
  sortScore: ['[data-t-sort="score"]', V, "drive-need.mjs:80"],
  sortExp: ['[data-t-sort="exp"]', V, "screen-need.ts:681"],
  sortMark: [".mt thead .mt-hb b", V, "table/grid.tsx", "after: two sorts are set"],
  groupMenu: ["[data-mt-groups]", V, "table/grid.tsx"],
  groupStatus: ['[data-mt-item="group-status"]', V, "table/menus.tsx", "after: Group is clicked", "[data-mt-groups]"],
  groupHead: ["[data-mt-group]", V, "table/grid.tsx", "after: grouped by status"],
  search: ["[data-t-q]", V, "drive-need.mjs:75"],
  empty: ["[data-t-none]", V, "screen-table.ts:256", "after: a search no one matches"],
  reset: ["[data-t-reset]", V, "screen-table.ts:255", "after: a search no one matches"],
  viewBest: ['[data-t-view="best"]', V, "drive-need.mjs:111"],
  viewTabs: ["[data-t-view]", V, "drive-need.mjs:112"],
  saveView: ["[data-mt-view]", V, "views/tabs.tsx"],
  tick: ['[data-tp="people"] [data-t-row] [data-mt-tick]', V, "drive-need.mjs:76"],
  bulkBar: ["[data-t-bulk]", V, "drive-need.mjs:76", "after: a row is ticked"],
  bulkCount: ["[data-t-nticked]", V, "drive-need.mjs:76", "after: a row is ticked"],
  setStatus: ['[data-t-menu="edit"]', V, "drive-need.mjs:121", "after: a row is ticked"],
  exportMenu: ['[data-t-menu="export"]', V, "drive-need.mjs:115"],
  csvTicked: ['[data-t-csv="ticked"]', V, "screen-table.ts:130", "after: Export is clicked", '[data-t-menu="export"]'],
  csvView: ['[data-t-csv="view"]', V, "drive-need.mjs:115", "after: Export is clicked", '[data-t-menu="export"]'],
  funnelNum: ["[data-s-step] .num", V, "drive-need.mjs:107"]
};
/* L:end */
const sel = k => L[k][0];

// T14: an action waits inside an expect with the step's message, so a missing part shows that message, never a bare time-out.
const hit = async (loc, m, method, ...args) => {
  await (method === "setInputFiles" ? expect(loc, m).toBeAttached() : expect(loc, m).toBeVisible());
  await loc[method](...args);
};

const SCORES = [91, 87, 84, 80, 76, 71, 65, 65, 52, 47];
// P01 and P03 start at Sourced, so "Set status" Selected on P01 to P03 (J8#11) moves two people up; P02 is at Selected already
const STAGE_OF = [0, 1, 0, 2, 1, 2, 2, 0, 0, 0].map(i => STAGES[i]);
const YEARS = [9, 8, 7, 7, 6, 5, 12, 6, 3, 2]; // P07 12 years and P08 6: the tie at 65 shows the second sort level

test("J8: Work the people table my way", async ({ page, app, ids, plant }) => {
  const people = plant.roster().people;
  const n1 = ids.next();
  const needUid = `need-${n1}`;
  // the need's two criteria, kept as the page's writer keeps them (plant.criteria, as J7 plants): the must-have "Python in production"
  // and one scored criterion; what the AI found for each person is planted with the person (plant.found).
  const crit = [
    {
      id: "c1",
      name: "Python in production",
      must: true,
      def: "Python in production (invented definition)"
    },
    {
      id: "c2",
      name: "Cloud platforms",
      must: false,
      w: 100,
      def: "Cloud platforms (invented definition)"
    }
  ];
  await plant.doc(
    "x.needs",
    await plant.criteria([
      {
        uid: needUid,
        need: "Data engineer",
        client: "Brivane Group",
        clientTeam: "Data platform",
        own: ["Ilse Marvent"],
        closes: "2027-03-31",
        state: "searching",
        mine: true,
        found: 10,
        added: people.map((p, i) => ({
          id: p.id,
          s: STAGES.indexOf(STAGE_OF[i])
        })) /* each add carries its step (0 Sourced), as the page stores an add (screen-need.ts stepN) */,
        note: "invented record for journey J8",
        crit,
        critOK: {
          at: "2026-12-01T08:00:00.000Z",
          by: "Ilse Marvent"
        } /* the criteria confirmed: the table shows the scores (data.ts critOK) */,
        people: people.map((p, i) => ({
          id: p.id,
          name: p.name,
          score: SCORES[i],
          stage: STAGE_OF[i],
          years: YEARS[i],
          python: i < 6 ? "yes" : "no"
        }))
      }
    ])
  );
  // P01 to P06 hold the must-have, P07 to P10 do not; "Cloud platforms" gives the score: 100, then three at 70 (P01 to P04 stand in
  // "Best matches", 70 or more), then 30 (P07 and P08 tie), then 0
  const CLOUD = ["met", ...Array(3).fill("probable"), ...Array(4).fill("not_stated"), "not_met", "not_met"];
  await plant.data({
    invented: true,
    people: people.map((p, i) => ({
      id: p.id,
      name: p.name,
      headline: p.headline,
      email: p.email,
      ...(i ? {} : { location: "Lumen-sur-Brivane Metropolitan Area Belgium, Belgium", years_total: YEARS[0] }),
      stage: "Sourced",
      evaluation: plant.found({ c1: i < 6 ? "met" : "not_met", c2: CLOUD[i] })
    }))
  });
  const rows = () => page.locator(sel("row"));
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
  const head = name =>
    page
      .locator('[data-tp="people"] thead th')
      .filter({ hasText: new RegExp(`^\\s*${name}`, "i") })
      .first();
  let said = ""; // the message of the step now running: x() waits for the header inside an expect with it
  const x = async loc => {
    await expect(loc, said).toBeVisible();
    return (await loc.boundingBox()).x;
  };
  const card = () => page.locator(sel("needCard")).filter({ hasText: "Data engineer" }).first();
  const counts = async (m, sourced, contacted, selected) => {
    for (const [i, n] of [
      [0, sourced],
      [1, selected],
      [2, contacted]
    ])
      if (n != null) await expect(page.locator(`[data-s-step="${i}"] .num`).first(), m).toHaveText(String(n));
  };
  let csv: string[] | null = null;

  // runner part L3: signed in as the cast account R1. Not called before the part exists, so the journey's planned red-first step stays the first failure today;
  // the assertion that asks for the part is the first line of step 2.
  if (typeof app.signIn === "function") await app.signIn(page, "R1");

  await step("J8#1", async () => {
    const m = "J8: expected: the table with the new columns";
    said = m;
    await page.goto("/app/ui/index.html");
    await hit(page.locator(sel("needsList")), m, "click"); // Home > All needs
    await expect(card(), m).toBeVisible(); // the planted need
    await hit(card(), m, "click"); // the Need page
    await page.getByRole("tab", { name: /^People/ }).click();
    await expect(rows().filter({ hasText: people[0].name }), m).toHaveCount(1); // the planted people
    // a town too long for the column is cut short: the years after it are read whole
    const cut = await page.getByText(`· ${YEARS[0]} years`, { exact: true }).evaluate(el => {
      const line = el.parentElement?.getBoundingClientRect().right ?? 0;
      return el.getBoundingClientRect().right - line;
    });
    expect(cut, m + " (the years after a long town)").toBeLessThan(1);
    // each line says where the person stands by score
    const rankAt = await page
      .locator('[data-tp="people"] thead th')
      .evaluateAll(h => h.findIndex(e => /^\s*Rank/.test(e.textContent ?? "")));
    const ranks = await rows().evaluateAll((r, i) => r.map(e => Number(e.children[i]?.textContent)), rankAt);
    expect(
      [...ranks].sort((a, b) => a - b),
      m + " (a rank on every line)"
    ).toEqual(people.map((_, i) => i + 1));
    await hit(page.locator(sel("colsButton")), m, "click");
    // the signed columns (job title, company, status, score, experience, education, languages, skills, sequence, in the CRM, owner,
    // source, added, last activity) and one per criterion, shown or waiting in the menu
    const lines = page.locator("[data-mt-col]");
    await expect(lines, m + " (every column in the menu)").toHaveCount(15 + crit.length);
    for (const c of ["skills", "company", "exp", "edu", "lang"])
      await hit(page.locator(`[data-mt-switch="${c}"]`), m, "click"); // shown
    await expect(head("Skills"), m + " (Skills shown)").toBeVisible();
    await hit(page.locator('[data-mt-switch="skills"]'), m, "click");
    await expect(head("Skills"), m + " (no Skills header)").toHaveCount(0);
    expect(await x(head("Company")), m + " (Company after Job before the drag)").toBeGreaterThan(await x(head("Job")));
    // drag Company before Job: in the menu, the line is carried onto the Job line
    const g = await page.locator('[data-mt-col="company"]').boundingBox(),
      t = await page.locator('[data-mt-col="title"]').boundingBox();
    if (!g || !t) throw new Error(m + " (a column line has no box)");
    await page.mouse.move(g.x + 24, g.y + g.height / 2);
    await page.mouse.down();
    await page.mouse.move(g.x + 24, t.y + 4, { steps: 12 });
    await page.mouse.up();
    await page.keyboard.press("Escape");
    await expect.poll(async () => (await x(head("Company"))) < (await x(head("Job"))), { message: m }).toBe(true);
  });

  await step("J8#2", async () => {
    expect(
      typeof app.signIn,
      "J8#2: needs the runner part L3: a page signed in as a cast account (app.signIn(page, account))"
    ).toBe("function");
    const m = "J8: expected: the table as it was";
    said = m;
    await page.locator(sel("scroller")).evaluate(el => {
      el.scrollLeft = 0;
    });
    const nameX = await x(head("Name")),
      companyX = await x(head("Company"));
    await expect(page.locator(sel("scroller")), m).toBeAttached();
    await page.locator(sel("scroller")).evaluate(el => {
      el.scrollLeft = 1500;
    });
    expect(Math.abs((await x(head("Name"))) - nameX), m + " (the Name column keeps its place)").toBeLessThan(2);
    expect(await x(head("Company")), m + " (Company moved while scrolled)").not.toBe(companyX);
    await page.locator(sel("scroller")).evaluate(el => {
      el.scrollLeft = 0;
    });
    expect(await x(head("Company")), m).toBe(companyX);
    expect(await x(head("Name")), m).toBe(nameX);
  });

  await step("J8#3", async () => {
    const m = "J8: expected: the table sorted on two levels";
    await expect(page.locator(sel("sortMark")), m + " (no sort mark before)").toHaveCount(0);
    await hit(page.locator(sel("sortScore")), m, "click");
    await hit(page.locator(sel("sortExp")), m, "click", { modifiers: ["Shift"] });
    await expect(page.locator(sel("sortMark")), m + " (the marks 1 and 2)").toHaveText(["1", "2"]);
    const names = await rows().evaluateAll(r => r.map(e => ("innerText" in e ? e.innerText : "")));
    const at = p => names.findIndex(t => t.includes(p.name));
    expect(at(people[6]), m + " (P07, 12 years, before P08, 6 years)").toBeLessThan(at(people[7]));
    // the table opens sorted by score, high first (the view "All people", screen-need.ts views): a click on Score turns that order round
    expect(at(people[1]), m + " (by score, low first after the click: P02, 70, before P01, 100)").toBeLessThan(
      at(people[0])
    );
  });

  await step("J8#4", async () => {
    const m = "J8: expected: the group folded";
    await hit(page.locator(sel("groupMenu")), m, "click");
    await hit(page.locator(sel("groupStatus")), m, "click");
    const folded: [string, number][] = [
      [STAGES[0], 5],
      [STAGES[2], 3],
      [STAGES[1], 2]
    ];
    for (const [s, n] of folded)
      await expect(
        page
          .locator(sel("groupHead"))
          .filter({ hasText: s })
          .filter({ hasText: String(n) }),
        m
      ).toHaveCount(1);
    const contacted = page.locator(sel("groupHead")).filter({ hasText: "Contacted" });
    const before = await rows().count();
    await hit(contacted.locator("[data-mt-fold]"), m, "click");
    await expect(rows(), m + " (the 3 Contacted rows are hidden)").toHaveCount(before - 3);
    await expect(contacted, m + " (the header still says 3)").toContainText("3");
    await hit(page.locator(sel("groupMenu")), m, "click");
    await hit(page.locator(sel("groupStatus")), m, "click"); // the same choice: no groups
    await expect(rows(), m).toHaveCount(10);
  });

  await step("J8#5", async () => {
    const m = "J8: expected: the rows that pass the filter";
    await expect(rows(), m + " (10 rows before)").toHaveCount(10);
    await hit(page.locator('[data-mt-menu="c-c1"]'), m, "click"); // the head of "Python in production"
    await hit(page.locator('[data-mt-item="filter"]'), m, "click");
    await hit(page.getByRole("dialog", { name: "Filter" }).getByText("Yes", { exact: true }), m, "click");
    await page.keyboard.press("Escape");
    await expect(rows(), m).toHaveCount(6);
    for (let i = 0; i < 6; i++) await expect(rows().filter({ hasText: people[i].name }), m).toHaveCount(1);
    await hit(page.locator("[data-mt-untag]"), m, "click");
    await expect(rows(), m).toHaveCount(10);
  });

  await step("J8#6", async () => {
    const m = "J8: expected: the rows that match";
    const target = people[3]; // P04 (the plan's Teodor Vallisk): a name from the roster
    const word = target.lastName;
    await openSearch(page);
    await hit(page.locator(sel("search")), m, "click");
    await page.keyboard.type(word.slice(0, 4), { delay: 20 });
    await expect(rows(), m + " (narrows while typing)").toHaveCount(1);
    await page.keyboard.type(word.slice(4), { delay: 20 });
    await expect(page.locator("[data-mt-offer]"), m).toContainText(target.name);
    await expect(rows().first(), m).toContainText(target.name);
    await page.locator(sel("search")).fill("");
    await expect(rows(), m).toHaveCount(10);
    await page.locator(sel("search")).blur();
  });

  await step("J8#7", async () => {
    const m = "J8: expected: every row again";
    await hit(page.locator(sel("search")), m, "fill", "qzxv");
    await expect(page.locator(sel("empty")), m).toContainText("qzxv");
    await expect(rows(), m + " (0 rows before the clearing)").toHaveCount(0);
    await hit(page.locator(sel("reset")), m, "click");
    await expect(rows(), m).toHaveCount(10);
  });

  await step("J8#8", async () => {
    const m = 'J8: expected: the view "Best"';
    for (const t of ["All", "To review", "To answer", "Best"])
      await expect(page.locator(sel("viewTabs")).filter({ hasText: t }), m + " (tab " + t + ")").toHaveCount(1);
    await expect(rows(), m + " (10 rows before)").toHaveCount(10);
    await hit(page.locator(sel("viewBest")), m, "click");
    await expect(rows(), m).toHaveCount(4);
    for (let i = 0; i < 4; i++) await expect(rows().filter({ hasText: people[i].name }), m).toHaveCount(1);
  });

  await step("J8#9", async () => {
    const m = "J8: expected: a new view tab";
    const tab = page.locator(sel("viewTabs")).filter({ hasText: "Python yes, top four" });
    await expect(tab, m + " (no such tab before)").toHaveCount(0);
    await hit(page.locator(sel("saveView")), m, "click");
    await hit(page.getByRole("textbox", { name: "Name of the view" }), m, "fill", "Python yes, top four");
    await page.keyboard.press("Enter");
    await expect(tab, m).toHaveCount(1);
    await expect
      .poll(
        async () =>
          JSON.stringify((await plant.sql("select value from app_state where key like 'own/%/ui.table'"))[0]?.value),
        { message: m + " (ui.table holds the view)" }
      )
      .toContain("Python yes, top four"); // the page's store writes a moment after the change: read until it has
    await page.reload();
    await expect(tab, m + " (the tab is still there after a reload)").toHaveCount(1);
  });

  await step("J8#10", async () => {
    const m = "J8: expected: the list of steps opens";
    await expect(page.locator(sel("bulkBar")), m + " (no bulk bar before the ticks)").toHaveCount(0);
    for (let i = 0; i < 3; i++)
      await hit(rows().filter({ hasText: people[i].name }).locator("[data-mt-tick]"), m, "click");
    await expect(page.locator(sel("bulkCount")), m).toHaveText("3 ticked");
    await expect(page.locator(sel("bulkBar")), m).toContainText("ticked");
    // the signed "Add to CRM" is the button the screen words "Add to the CRM"
    for (const b of ["Mark as selected", "Add to a sequence", /^Add to (the )?CRM$/, "Set status"])
      await expect(
        page.locator(sel("bulkBar")).getByRole("button", { name: b }).first(),
        m + " (" + b + ")"
      ).toBeVisible();
    // what the bar has no room for stands behind "..." and works from there
    const bar = page.locator(sel("bulkBar")),
      behind = async (name: string) => {
        const act = bar.getByRole("button", { name }).first();
        if (!(await act.isVisible())) await hit(bar.locator("[data-mt-more]"), m + ' ("...")', "click");
        await expect(act, m + " (" + name + ")").toBeVisible();
        return act;
      };
    const file = page.waitForEvent("download");
    await hit(await behind("Export CSV"), m + " (Export CSV)", "click");
    expect((await file).suggestedFilename(), m + " (the file of the ticked)").toMatch(/\.csv$/);
    await hit(await behind("Remove"), m + " (Remove)", "click");
    const ask = page.getByRole("alertdialog");
    await expect(ask, m + " (Remove asks first)").toContainText("Remove 3 people from this need?");
    await hit(ask.getByRole("button", { name: "Cancel" }), m + " (kept)", "click");
    await expect(page.locator(sel("bulkCount")), m).toHaveText("3 ticked");
    await hit(page.locator(sel("setStatus")), m, "click");
    // the list of steps is the menu under "Set status"; the bar's own "Mark as selected" is a status button too
    for (const s of STAGES.slice(0, 3))
      await expect(
        page.locator(`[role="menu"] [data-t-bedit="status"][data-v="${s}"]`),
        m + " (step " + s + ")"
      ).toHaveCount(1);
    // the menu holds the six steps of the settings, in order, then "Skipped" (a skip asks its reason, screen-need.ts edit)
    expect(
      await page.locator('[role="menu"] [data-t-bedit="status"]').evaluateAll(b => b.map(e => e.dataset.v)),
      m + " (the six steps of the settings)"
    ).toEqual([...STAGES, "Skipped"]);
  });

  await step("J8#11", async () => {
    const m = "J8: expected: the funnel counts follow";
    // each step counts the people who reached it (as J7#8 and the Needs list card): Selected 5 (2 at Selected, 3 further), Contacted 3
    await counts(m + " (" + STAGES[1] + " 5 before)", null, 3, 5);
    await hit(page.locator(`[role="menu"] [data-t-bedit="status"][data-v="${STAGES[1]}"]`), m, "click");
    // a move to Selected asks a reason per person first (signed J22.1, reason.ts): one reason for all, then Enter saves
    await hit(
      page.locator("[data-rs-pop] [data-rs-all] input"),
      m + " (the reasons pop-up)",
      "fill",
      "Strong pipeline work"
    );
    await page.keyboard.press("Enter");
    await expect(page.locator("[data-rs-pop]"), m + " (the pop-up closes on Save)").toHaveCount(0);
    await counts(m, null, 3, 7);
    await page.reload();
    await counts(m, null, 3, 7);
    await hit(page.locator('.side .nav a[data-go="o01-needs"]'), m, "click");
    // compare with the Needs list card: ten, seven of them past Sourced, nobody replied or sent yet
    for (const f of [
      /(?<!\d)3\s*To review/,
      new RegExp(`(?<!\\d)0\\s*${STAGES[3]}`),
      new RegExp(`(?<!\\d)0\\s*${STAGES[5]}`)
    ])
      await expect(card(), m).toContainText(f);
    await expect
      .poll(() => stepHome(people[2]), {
        message: m + " (status home: the people document holds P03 at " + STAGES[1] + ", step 1)"
      })
      .toContain(1); // the page's store writes a moment after the change: read until it has
    await hit(card(), m, "click");
  });

  await step("J8#12", async () => {
    const m = "J8: expected: a CSV file of the ticked people";
    for (let i = 0; i < 3; i++) {
      const box = rows().filter({ hasText: people[i].name }).locator("[data-mt-tick]");
      if ((await box.getAttribute("aria-pressed")) !== "true") await hit(box, m, "click");
    }
    await hit(page.locator(sel("exportMenu")), m, "click");
    // with lines ticked the menu says so, and each file holds the ticked alone
    await expect(page.locator(sel("csvTicked")), m).toContainText("CSV, the 3 ticked");
    await expect(page.locator('[data-t-xlsx="ticked"]'), m + " (Excel)").toContainText("3 ticked");
    await expect(page.locator("[data-t-pdf]"), m + " (PDF of this view)").toBeVisible();
    const download = page.waitForEvent("download", { timeout: 10_000 });
    await hit(page.locator(sel("csvTicked")), m, "click");
    const file = await download.catch(() => null);
    expect(file, m + " (a download starts)").not.toBeNull();
    if (!file) throw new Error(m + " (a download starts)");
    const { readFileSync } = await import("node:fs");
    csv = readFileSync(await file.path(), "utf8")
      .trim()
      .split("\n");
    expect(csv.length, m + " (a header and 3 lines)").toBe(4);
    for (let i = 0; i < 3; i++) expect(csv.slice(1).join("\n"), m).toContain(people[i].name);
    const heads = csv[0].split(",").map(c => c.replace(/"/g, "").trim());
    // the CSV holds the columns the table shows: a view carries its own shown columns (screen-table.ts apply), and the view open here
    // ("Python yes, top four", saved from "Best matches") shows Skills, which J8#1 hid in "All people" only
    expect(heads.includes("Skills"), m + " (Skills in the CSV as in the table)").toBe(
      (await head("Skills").count()) > 0
    );
    expect(heads.indexOf("Company"), m + " (Company before Job)").toBeLessThan(heads.indexOf("Job"));
    // signed J8.12: PDF answers with a toast, choose Save as PDF in the print view (screen-table.ts:405)
    await hit(page.locator(sel("exportMenu")), m, "click");
    await hit(page.locator("[data-t-pdf]"), m, "click");
    await expect(page.locator("[data-rp] [data-rp-print]"), m + " (the report is shown first)").toBeVisible();
    const paper = page.frameLocator("[data-rp] iframe");
    await expect(paper.locator("h1"), m + " (the report's title)").toBeVisible();
    await expect(paper.locator("tbody tr:not(.group)"), m + " (the ticked lines)").toHaveCount(3);
  });
});
