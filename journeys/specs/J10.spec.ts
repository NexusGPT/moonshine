/* J10: search by hand with every field (J10#1 to J10#9).
   Invented data only: the open need is the invented need "Data engineer" of Brivane Group (sample/invented-names.json);
   every typed value is a plain value of the page file of search values (lists.ts) or an invented word.
   Red first: J10#1 "J10: expected: the title in "Your search"" (the open need "Data engineer" is not drawn today).
   L3 (sign in as a cast account) is used when the runner has it (app.signIn); until then the app opens as it is today (rule T4).
   Round 2: every locator of a kept screen comes from the screen's code or from a seed click test (source beside it). */

import { test, expect, step } from "../lib/journey.ts";
import { openNeed } from "../lib/pages.ts";

/* LOCATORS: "<screen state>:<name>" -> css selector. The probe (out/probe-locators.mjs) opens each state in today's sample mode and counts them. */
const LOC = {
  "home:needEntry": '.nav a[data-go="o01-needs"]', // the menu's Needs page: public/app/ui/shell/side.tsx
  "need:newSearch": "[data-nd-run]", // "New search" in the head of a need with no search yet: public/app/ui/need/head.tsx
  "search:wayManual": 'dialog[open] [data-s-way="manual"]', // the way of the search window: public/app/ui/search/pane.tsxn.ts:316, drive-search.mjs:45
  "manual:sheet": '[data-s-sheet="manual"]', // public/app/ui/search/sheet.tsx
  "manual:summary": "[data-s-sum]", // the lines of the sheet that hold a value: search/sheet.tsx
  "manual:sources": "[data-s-where] [data-s-src]", // the two sources: the line Sources of the sheet
  "manual:section": "[data-s-sec]", // the 6 groups of the sheet: search/sheet.tsx
  "manual:suggestion": "[data-s-sug]", // suggested values: drive-search.mjs:47
  "manual:chipInc": '[data-s-val="inc"]', // chips (Can have): drive-search.mjs:57
  "manual:chipExc": '[data-s-val="exc"]', // chips left out: drive-search.mjs:57
  "manual:find": "[data-s-ta]", // the typing box of a list field: drive-search.mjs:59
  "manual:dropdown": "[data-s-tal]", // the list under the box: drive-search.mjs:60
  "manual:tag": "[data-s-from]", // "Searched on ..." tag: drive-search.mjs:62
  "manual:none": "[data-s-none]", // a city not in the list: drive-search.mjs:68
  "manual:addRow": "[data-s-typed]", // the "live search" row: drive-search.mjs:68
  "manual:prof": "[data-s-prof]", // proficiency levels: drive-search.mjs:73
  "manual:seniorFind": "[data-s-of]", // seniority find box: drive-search.mjs:75
  "manual:option": "[data-s-opt]", // the seniority values: drive-search.mjs:75
  "manual:rangeFrom": '[data-s-r="0"]', // years from: public/app/ui/screen.ts:578
  "manual:rangeTo": '[data-s-r="1"]', // years to: screen.ts:578
  "manual:keywords": "[data-s-kexpr]", // the keyword box: screen.ts:583, drive-search.mjs:77
  "manual:keywordWarn": "[data-s-kstop]", // the note / warning on ignored words: drive-search.mjs:77
  "manual:run": "dialog[open] [data-s-run]", // "Run search" at the top of the sheet
  "manual:spotlights": '[data-s-sec="spot"]' // the Spotlights section: screen.ts (data-s-sec), data.ts:185
};
const FIELD = {
  industries: '[data-s-grp="ind"]',
  locations: '[data-s-grp="loc"]',
  languages: '[data-s-grp="lang"]',
  titles: '[data-s-grp="titles"]',
  seniority: '[data-s-grp="level"]',
  years: '[data-s-grp="years"]',
  keywords: '[data-s-grp="key"]',
  spotlights: '[data-s-grp="spot"]'
}; // drive-search.mjs:57-77, data.ts:179-185
const sel = (page, key) => page.locator(LOC[key]);
const inSummary = (page, text) => sel(page, "manual:summary").filter({ hasText: text }).first();
async function openField(page, name, M) {
  const f = page.locator(FIELD[name]).first(); // every field is a line of the one sheet
  if (await page.locator(".sw-pop").count()) await page.locator(".sw-side h3").first().click(); // a press outside closes the editor that is open
  await expect(f, M).toBeVisible();
  await f.click();
}

test("J10: search by hand with every field", async ({ page, app, ids, plant }) => {
  // ---- plant at the head: N1 and x.ui with N1 open
  const n1 = ids.next();
  let picked = ""; // the suggested job title added at J10#1
  await plant.doc("x.needs", [
    {
      id: n1,
      need: "Data engineer",
      client: "Brivane Group",
      clientTeam: "Data platform",
      critOK: { at: "1 December 2026" },
      state: "searching",
      found: 10,
      people: [],
      invented: true
    }
  ]);
  await plant.doc("x.ui", { open: 0 });
  const runDocs = async () =>
    Number(
      (await plant.sql("select count(*)::int as n from app_state where key ~ '^@server/people-run\\.[a-z0-9-]+$'"))[0].n
    );
  if (typeof app.signIn === "function") await app.signIn(page, "R1"); // L3, when the runner has it

  await step("J10#1", async () => {
    const M = `J10: expected: the title in "Your search"`;
    await page.goto("/app/ui/index.html");
    await openNeed(page, "Data engineer");
    await expect(sel(page, "need:newSearch").first(), M).toBeVisible(); // signed J10.1: "New search" on the Need page
    await sel(page, "need:newSearch").first().click();
    await expect(sel(page, "search:wayManual"), M).toBeVisible();
    await sel(page, "search:wayManual").click(); // the way "Select manually"
    await expect(sel(page, "manual:section"), M).toHaveCount(6); // the fields in 6 groups
    await expect(sel(page, "manual:sources"), M).toHaveCount(2); // the two sources
    await openField(page, "titles", M); // a line opens the field's editor
    await expect(
      sel(page, "manual:tag")
        .or(page.getByText(/Searched on the people search/i))
        .first(),
      M
    ).toBeVisible(); // job titles marked "Searched on the people search"
    await expect(
      sel(page, "manual:tag")
        .filter({ hasText: /Searched in / })
        .first(),
      M
    ).toBeVisible(); // the tag names the people search: "Searched in <its name>" (screen.ts:561)
    const sug = sel(page, "manual:suggestion").first(); // the first title the open field, Job titles, suggests
    await expect(sug, M).toBeVisible();
    picked = (await sug.getAttribute("data-s-sug")) ?? "";
    expect(picked, M + " (a suggested title)").not.toBe("");
    await expect(inSummary(page, picked), M).toHaveCount(0); // absent before the act
    await sug.click();
    await expect(inSummary(page, picked), M).toBeVisible();
  });

  await step("J10#2", async () => {
    const M = "J10: expected: the chips";
    await openField(page, "industries", M);
    const box = sel(page, "manual:find");
    await expect(box, M).toBeVisible();
    const before = await sel(page, "manual:chipInc").count();
    await box.click();
    await box.fill("softw");
    await expect(page.locator("[data-s-tal] mark").first(), M).toBeVisible(); // the typing narrows and marks the match (drive-search.mjs:60)
    await page.keyboard.press("Enter"); // Enter adds a chip
    await expect(sel(page, "manual:chipInc"), M).toHaveCount(before + 1);
    await box.fill("util");
    await page.keyboard.press("Shift+Enter"); // Shift Enter adds one marked as left out
    await expect(sel(page, "manual:chipExc"), M).toHaveCount(1);
  });

  await step("J10#3", async () => {
    const M = "J10: expected: the area chip";
    await openField(page, "locations", M);
    await sel(page, "manual:find").click();
    await expect(sel(page, "manual:dropdown").locator("[data-s-tag]").first(), M).toBeVisible(); // regions, countries and metro areas by group
    const before = await sel(page, "manual:chipInc").count();
    await sel(page, "manual:find").fill("bruss");
    await sel(page, "manual:dropdown").locator('[data-s-tav="Brussels Area, Belgium"]').click(); // drive-search.mjs:67
    await expect(sel(page, "manual:chipInc"), M).toHaveCount(before + 1);
    await sel(page, "manual:find").fill("ghent"); // a city not in the list
    await expect(sel(page, "manual:none"), M).toHaveCount(1); // offered as a live people search (drive-search.mjs:68)
    await expect(sel(page, "manual:addRow"), M).toHaveCount(1);
    await sel(page, "manual:addRow").click();
    await expect(sel(page, "manual:chipInc").filter({ hasText: /Ghent/i }).first(), M).toBeVisible();
  });

  await step("J10#4", async () => {
    const M = "J10: expected: the language chip with its level";
    await openField(page, "languages", M);
    await sel(page, "manual:find").click();
    await sel(page, "manual:find").fill("dutch");
    await expect(sel(page, "manual:chipInc").filter({ hasText: /Dutch/i }), M).toHaveCount(0); // absent before
    await page.keyboard.press("Enter");
    await expect(sel(page, "manual:prof"), M).toHaveCount(5); // five proficiency levels
    await sel(page, "manual:prof").nth(3).click(); // the fourth of the five levels (drive-search.mjs:73)
    await expect(sel(page, "manual:chipInc").filter({ hasText: /Dutch/i }).first(), M).toBeVisible();
    await expect(page.locator('[data-s-prof][aria-checked="true"]'), M).toContainText(/Full professional/i);
  });

  await step("J10#5", async () => {
    const M = "J10: expected: the title chip";
    await openField(page, "titles", M);
    await sel(page, "manual:find").click();
    await sel(page, "manual:find").fill("Analytics engineer");
    await expect(sel(page, "manual:chipInc").filter({ hasText: "Analytics engineer" }), M).toHaveCount(0); // absent before
    await expect(sel(page, "manual:addRow").first(), M).toBeVisible(); // an "Add" row
    await page.keyboard.press("Enter");
    await expect(sel(page, "manual:chipInc").filter({ hasText: "Analytics engineer" }).first(), M).toBeVisible();
  });

  await step("J10#6", async () => {
    const M = "J10: expected: the value ticked";
    await openField(page, "seniority", M);
    await expect(sel(page, "manual:option"), M).toHaveCount(10); // 10 values with a find box
    await expect(page.locator('[data-s-opt][aria-checked="true"]'), M).toHaveCount(0); // absent before
    await sel(page, "manual:seniorFind").fill("sen");
    await page.keyboard.press("Enter"); // Enter ticks the first match (drive-search.mjs:75)
    await expect(
      page
        .locator('[data-s-opt][aria-checked="true"]')
        .filter({ hasText: /Senior/i })
        .first(),
      M
    ).toBeVisible();
  });

  await step("J10#7", async () => {
    const M = `J10: expected: the range in "Your search"`;
    await openField(page, "years", M);
    await expect(inSummary(page, /3 to 8/), M).toHaveCount(0); // absent before
    await sel(page, "manual:rangeFrom").fill("3");
    await sel(page, "manual:rangeFrom").press("Tab"); // the page takes a bound when it changes (screen.ts, "change" on [data-s-r]) and draws the field again
    await sel(page, "manual:rangeTo").fill("8");
    await sel(page, "manual:rangeTo").press("Tab");
    await expect(inSummary(page, /3 to 8 years/), M).toBeVisible();
  });

  await step("J10#8", async () => {
    const M = `J10: expected: the keywords in "Your search"`;
    await openField(page, "keywords", M);
    const box = sel(page, "manual:keywords");
    await expect(box, M).toBeVisible();
    await expect(page.locator('[data-s-kop="AND"]'), M).toBeVisible();
    await expect(page.locator('[data-s-kop="OR"]'), M).toBeVisible();
    await expect(sel(page, "manual:keywordWarn").first(), M).toContainText(/skips|ignores/i); // the note on the words the search ignores
    await box.fill("Python AND (Airflow OR Dagster)");
    await box.press("Tab"); // the page takes the expression when it changes (screen.ts, "change" on [data-s-kexpr])
    await expect(inSummary(page, /Dagster/), M).toBeVisible();
    await expect(sel(page, "manual:keywordWarn").first(), M).not.toContainText(/ignores/i); // no warning yet: nothing quoted
    await box.fill('"head of data"');
    await box.press("Tab"); // the page takes the expression when it changes (screen.ts, "change" on [data-s-kexpr])
    await expect(sel(page, "manual:keywordWarn").first(), M).toContainText(/ignores/i); // the warning on the quoted phrase that holds "of"
    await expect(inSummary(page, /head of data/), M).toBeVisible();
  });

  await step("J10#9", async () => {
    const M = "J10: expected: the search runs";
    await expect(page.locator(FIELD.spotlights), M).toBeVisible();
    await openField(page, "spotlights", M);
    await expect(page.getByText("Open to work").first(), M).toBeVisible(); // six spotlights of the page file
    await expect(page.getByText("More likely to respond").first(), M).toBeVisible();
    const before = await runDocs();
    await page.getByText("Open to work").first().click(); // the first of the six
    await expect(inSummary(page, "Open to work"), M).toBeVisible();
    await sel(page, "manual:run").first().click();
    // "Run search" opens the criteria of the new search with "Run the search" (signed J9.6, the same flow for every way)
    const runIt = page
      .locator("#view button")
      .filter({ hasText: /^\s*(Run the search|Confirm and search)\s*$/ })
      .first();
    await expect(runIt, M).toBeVisible();
    await runIt.click();
    await expect.poll(runDocs, { message: M, timeout: 20000 }).toBe(before + 1); // one click, one run
    expect(await runDocs(), M).toBe(before + 1);
    await page.reload();
    await expect(
      page
        .locator("#view")
        .getByText(/Data engineer/)
        .first(),
      M
    ).toBeVisible(); // reload check: the need's page stands, on its Searches tab
    const mine = async () => {
      const doc = (await plant.sql("select value from app_state where key = 'x.searches'"))[0]?.value;
      const searches = Array.isArray(doc) ? doc : Array.isArray(doc?.d) ? doc.d : []; // the page stores its documents as { v, d } (plant.ts)
      return JSON.stringify(searches.find(s => JSON.stringify(s).includes(picked)) ?? {}); // the new search, wherever the list keeps it
    };
    for (const v of [
      picked,
      "Software",
      "Ghent",
      "Dutch",
      "Analytics engineer",
      "Senior",
      "head of data",
      "Open to work"
    ]) {
      await expect
        .poll(async () => (await mine()).toLowerCase(), { message: `${M} (the stored search holds ${v})` })
        .toContain(v.toLowerCase()); // read until the page's write has landed; as typed: "ghent" is kept in the case it was typed; "Dagster" is not kept: J10#8 replaced that expression by "head of data"
    }
    const runs = await plant.sql("select key from app_state where key ~ '^@server/people-run\\.[a-z0-9-]+$'");
    expect(runs.length, M).toBe(before + 1);
    // a sentence kept by an older page under a key of the need: it does not say which need it was written for, so it is never shown
    const person = (await plant.sql("select key from app_state where key like 'own/%' limit 1"))[0].key;
    await plant.doc(person.replace(/[^/]+$/, "ui.search"), {
      byNeed: { [n1]: "Looking for an FDE", "": "Quay planner in Ghent, written for no need" },
      ov: {},
      force: []
    });
    // a sentence belongs to its own need: one written for no need is not offered on the need, where nobody wrote one
    const said = "J10: expected: an empty box on a need where nobody wrote a sentence";
    await page.goto("/app/ui/index.html?view=o01-need&tab=searches");
    const tab = page.locator('[data-tp="searches"]');
    const describe = tab.locator('[data-s-way="jd"]');
    await expect(tab.getByRole("button", { name: "New search" }).or(describe).first(), said).toBeVisible();
    if (!(await describe.count())) await tab.getByRole("button", { name: "New search" }).first().click();
    await page.locator('[data-s-way="jd"]').first().click();
    await expect(page.locator(".sw [data-s-sq]"), said).toHaveValue("");
    // Edit of a saved search that began as a sentence opens on Describe, with its sentence
    const kept = "J10: expected: the sentence of the saved search stands in Describe";
    await page.keyboard.press("Escape");
    const doc = (await plant.sql("select value from app_state where key = 'x.searches'"))[0]?.value;
    const list = Array.isArray(doc) ? doc : (doc?.d ?? []);
    await plant.doc("x.searches", [
      ...list,
      {
        id: ids.next(),
        name: "Rail planners",
        way: "sentence",
        text: "Rail planners in Antwerp",
        src: "people search",
        need: 0,
        state: "Running",
        sched: "Once",
        found: 0,
        runs: [],
        fields: { loc: { inc: ["Antwerp"], exc: [], range: null } },
        invented: true
      }
    ]);
    await page.goto("/app/ui/index.html?view=o01-need&tab=searches");
    await page.locator("[data-sx-item]").filter({ hasText: "Rail planners" }).first().click();
    await page.locator("[data-sx-edit]").first().click();
    await expect(page.locator('.sw [data-s-way="say"]'), kept).toHaveAttribute("aria-checked", "true");
    await expect(page.locator(".sw [data-s-sq]"), kept).toHaveValue("Rail planners in Antwerp");
  });
});
