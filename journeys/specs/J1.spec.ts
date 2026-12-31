/* J1 · Start it alone on my machine.
   Invented data only: account Noor Example at example.com, the sample agency written by scripts/seed-sample.ts.
   Runner parts this journey waits for: L2 (start an app from a copy).
   Written before the parts exist: a missing part shows as its own message, never as an exception. */

import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, step, test } from "../lib/journey.ts";
import { plantFor } from "../lib/plant.ts";
import { productName } from "../lib/product-name.ts";

const L2_WORDS =
  "start an app from a repoCopy() with that copy's settings file and its own empty scratch database, give its address to the step and stop it at the end (app.startCopy)";

/** The text under a "## heading" of a README, up to the next "## ". Empty when there is no such heading. */
function section(md, headingRe) {
  const lines = md.split("\n");
  const at = lines.findIndex(l => /^##\s+/.test(l) && headingRe.test(l.replace(/^##\s+/, "")));
  if (at < 0) return "";
  const out: string[] = [];
  for (let i = at + 1; i < lines.length && !/^##\s+/.test(lines[i]); i += 1) out.push(lines[i]);
  return out.join("\n");
}

/** The first command written in a section: a line of a code fence, else the first inline code span. */
function firstCommand(text) {
  const fence = /```[a-z]*\n([^`]+?)```/s.exec(text);
  if (fence)
    return (
      fence[1]
        .split("\n")
        .map(l => l.replace(/^\$\s*/, "").trim())
        .find(l => l && !l.startsWith("#")) ?? ""
    );
  const span = /`([^`\n]+)`/.exec(text);
  return span ? span[1].trim() : "";
}

test("J1: start it alone on my machine", async ({ page, app, ids, repoCopy }) => {
  const copy = repoCopy(); // "the copy of the repository on the machine"
  const readme = () =>
    existsSync(path.join(copy, "README.md")) ? readFileSync(path.join(copy, "README.md"), "utf8") : "";
  const password = `invented-pass-${ids.next()}`;
  const account = { name: "Noor Example", email: "noor@example.com" };
  const state: {
    started: Awaited<ReturnType<typeof app.startCopy>> | null;
    command: string;
    db: ReturnType<typeof plantFor> | null;
    needName: string;
    keyBoxes: number;
  } = { started: null, command: "", db: null, needName: "", keyBoxes: 0 };
  const dbOf = () => {
    if (!state.db) throw new Error("J1: the copy's database is read before J1#2 started the copy");
    return state.db;
  };

  const counts = async () => ({
    people: (await dbOf().sql("select value from app_state where key = 'data'"))[0]?.value,
    needs: (await dbOf().sql("select value from app_state where key = 'x.needs'"))[0]?.value,
    clients: (await dbOf().sql("select count(*)::int as n from crm_company"))[0].n,
    contacts: (await dbOf().sql("select count(*)::int as n from crm_contact"))[0].n,
    sequences: (await dbOf().sql("select value from app_state where key = 'x.sequences'"))[0]?.value
  });
  // a page document is stored in the envelope the page reads, { v, d } (public/app/ui/store.ts get); the sequences document is { list, ... }
  const listOf = v => {
    const d = v && typeof v === "object" && "d" in v ? v.d : v;
    return Array.isArray(d) ? d : (d?.people ?? d?.needs ?? d?.list ?? d?.items ?? []);
  };

  const keyBoxCount = async () => page.locator("input[data-cc-key], input[aria-label^='API key of']").count();

  await step("J1#1", async () => {
    const md = readme();
    const heads = [
      /what is it|what it is/i,
      /^run it$/i,
      /^prove it$/i,
      /^where things are$/i,
      /does not do|NOT do/i,
      /not built/i
    ];
    const found = heads.map(re =>
      md.split("\n").some(l => /^##\s+/.test(l) && re.test(l.replace(/^##\s+/, "").trim()))
    );
    const runText = section(md, /^run it$/i);
    const oneCommand = firstCommand(runText);
    const oneTool = /container runtime|docker|podman/i.test(runText);
    expect(
      found.every(Boolean) && /^(pnpm|node|bash|sh|make|docker|podman)\b/.test(oneCommand) && oneTool,
      "J1: expected: the README answers what it is, how to run it, how to prove it, where things are, what it does not do, what is not built"
    ).toBe(true);
    state.command = oneCommand;
  });

  await step("J1#2", async () => {
    expect(typeof app.startCopy, `J1#2: needs the runner part L2: ${L2_WORDS}`).toBe("function");
    // The command is read from README > "Run it" (rule T13). The real start command exists today: package.json scripts.up = "node server/server.ts" (pnpm run up); the README of ce4503f
    // does not name it, so the step reads nothing and fails with the row's message until the README does.
    const command = firstCommand(section(readme(), /^run it$/i));
    // before the command: no address answers (T6)
    expect(command !== "", "J1: expected: terminal prints the app's address (the cut tree has no start command)").toBe(
      true
    );
    const started = await app.startCopy(copy, { settings: path.join(copy, "moonshine.settings.yaml") });
    state.started = started;
    state.command = command;
    expect(
      started.url ?? "",
      "J1: expected: terminal prints the app's address (the cut tree has no start command)"
    ).toMatch(/http:\/\/127\.0\.0\.1:\d+/);
    state.db = plantFor(started.databaseUrl);
    await page.goto(started.url);
    await expect(
      page.getByRole("button", { name: "Create the first account" }),
      "J1: expected: terminal prints the app's address (the cut tree has no start command)"
    ).toBeVisible();
  });

  await step("J1#3", async () => {
    expect(typeof app.startCopy, `J1#3: needs the runner part L2: ${L2_WORDS}`).toBe("function");
    const copyStarted = state.started;
    if (!copyStarted) throw new Error("J1: J1#3 needs the copy that J1#2 started");
    await page.goto(copyStarted.url);
    // WELCOME. Real screen today: public/app/ui/screen-welcome.js:60-96 is the Nexus first sign-in (fields [data-w-name] and a unit, button [data-w-create]); it has no
    // e-mail box, no password box and no "Create the first account" (local accounts: a part not built yet). The row's words are kept.
    // before the act: any app address leads back to Welcome (T6)
    await expect(
      page.getByRole("button", { name: "Create the first account" }),
      "J1: expected: Home opens, signed in as the administrator"
    ).toBeVisible();
    await expect(
      page.getByText(account.name, { exact: true }),
      "J1: expected: Home opens, signed in as the administrator"
    ).toHaveCount(0);
    for (const [name, file] of [
      ["MIT licence", "LICENSE"],
      ["README", "README.md"],
      ["Made to be forked", "docs/guides/fork-for-your-agency.md"]
    ])
      await expect(
        page.getByRole("link", { name }).first(),
        `J1: expected: "${name}" at the foot of Welcome opens the page it names`
      ).toHaveAttribute("href", new RegExp(`^https://github\\.com/.+/${file.replaceAll(".", "\\.")}$`));
    await page.getByLabel(/name/i).first().fill(account.name);
    await page.getByLabel(/e-?mail/i).fill(account.email);
    await page
      .getByLabel(/password/i)
      .first()
      .fill(password);
    await page.getByRole("button", { name: "Create the first account" }).click();
    // WELCOME (public/app/welcome/welcome.ts): after "Create the first account" the state "Name your team" (field team, button "Open <product>"), then Home opens.
    await page.locator("input[name=team]").fill("Noor Example team");
    await page.getByRole("button", { name: "Open " + productName() }).click();
    await expect(
      page.getByText(account.name, { exact: true }).first(),
      "J1: expected: Home opens, signed in as the administrator"
    ).toBeVisible();
    // what is left to set up stands on Home (it was the menu's "Setup")
    await expect(
      page.getByText("Get set up"),
      "J1: expected: Home opens, signed in as the administrator"
    ).toBeVisible();
    state.keyBoxes += await keyBoxCount();
    await page.reload();
    await expect(
      page.getByText(account.name, { exact: true }).first(),
      "J1: expected: Home opens, signed in as the administrator"
    ).toBeVisible();
    // the account: the sign-in library's "user" row (migration 0008), the administrator; the password is kept only as the library's hash in "account"
    // each read of what the clicks saved is repeated until it holds (expect.poll): the write may land a moment after the page moves on
    const usersOf = () => dbOf().sql('select id, administrator from "user" where email = $1', [account.email]);
    await expect
      .poll(async () => (await usersOf()).length, {
        message: "J1: expected: Home opens, signed in as the administrator"
      })
      .toBe(1);
    const users = await usersOf();
    expect(users[0].administrator, "J1: expected: Home opens, signed in as the administrator").toBe(true);
    await expect
      .poll(
        async () => {
          const kept = await dbOf().sql('select password from "account" where "userId" = $1', [users[0].id]);
          return kept.length > 0 && kept.every(k => !String(k.password ?? "").includes(password));
        },
        { message: "J1: expected: Home opens, signed in as the administrator" }
      )
      .toBe(true);
    // the team: the person is a member of the first team (tables member, team, membership)
    await expect
      .poll(
        async () =>
          (
            await dbOf().sql(
              "select t.name from membership ms join member m on m.id = ms.member_id join team t on t.id = ms.team_id where m.name = $1 and not m.sample",
              [account.name]
            )
          ).map(t => t.name),
        { message: "J1: expected: Home opens, signed in as the administrator" }
      )
      .toEqual(["Noor Example team"]);

    // a new installation holds no record: the sample agency comes only with its command
    const empty = "J1: expected: a new installation starts empty";
    const none = await counts();
    expect([listOf(none.people).length, listOf(none.needs).length, none.clients, none.contacts], empty).toEqual([
      0, 0, 0, 0
    ]);
    const chosen = "J1: expected: the sample agency written by its command is there, once";
    const seeded = spawnSync(process.execPath, ["scripts/seed-sample.ts"], {
      cwd: copy,
      env: { ...process.env, DATABASE_URL: copyStarted.databaseUrl },
      encoding: "utf8"
    });
    expect(seeded.status, `${chosen}: ${seeded.stderr}`).toBe(0);
    const c = await counts();
    const people = listOf(c.people);
    expect(people.length, chosen).toBe(10);
    expect(
      people.every(p => p && (p.sample === true || p.isSample === true || p.sampleMark)),
      chosen
    ).toBe(true);
    expect(listOf(c.needs).length, chosen).toBe(1);
    expect(c.clients, chosen).toBeGreaterThan(0);
    expect(c.contacts, chosen).toBeGreaterThan(0);
    expect(listOf(c.sequences).length, chosen).toBe(1);
    const once = {
      people: people.length,
      needs: listOf(c.needs).length,
      clients: c.clients,
      sequences: listOf(c.sequences).length
    };

    // the same command a second time on the same copy, then after a stop: the counts do not move, and the person is still signed in
    const again = () =>
      app.startCopy(copy, {
        settings: path.join(copy, "moonshine.settings.yaml"),
        databaseUrl: copyStarted.databaseUrl
      });
    const second = await again();
    expect(second.url ?? "", chosen).toMatch(/http:\/\/127\.0\.0\.1:\d+/);
    await second.stop();
    const third = await again();
    expect(third.url ?? "", chosen).toMatch(/http:\/\/127\.0\.0\.1:\d+/);
    const after = await counts();
    expect(
      {
        people: listOf(after.people).length,
        needs: listOf(after.needs).length,
        clients: after.clients,
        sequences: listOf(after.sequences).length
      },
      chosen
    ).toEqual(once);
    state.started = third;
    await page.goto(third.url);
    await expect(page.getByText(account.name, { exact: true }).first(), chosen).toBeVisible();
  });

  await step("J1#4", async () => {
    expect(typeof app.startCopy, `J1#4: needs the runner part L2: ${L2_WORDS}`).toBe("function");
    // Home's own words (public/app/ui/home/): the tiles "Open needs", "To review" and "Replies waiting". The menu shows none of these words.
    for (const words of ["Open needs", "To review", "Replies waiting"])
      await expect(page.getByText(words, { exact: true }).first(), "J1: expected: New need opens").toBeVisible();
    // "Create" button [data-s-new] and its menu item "Need" (data-go=o01-newneed): public/app/ui/home/home.tsx. New need is one page, its job text box [data-s-jd].
    // the sample is named where the set-up card stands now, behind "Connections"
    await page.locator("[data-hm-connections]").click();
    await expect(
      page.getByText("The Data engineer need and its people are a sample").first(),
      "J1: expected: New need opens"
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-setup]"), "J1: expected: New need opens").toHaveCount(0);
    await expect(page.locator("[data-s-jd]"), "J1: expected: New need opens").toHaveCount(0);
    await page.locator("[data-s-new]").click();
    await page.locator("[role=menuitem][data-go=o01-newneed]").click();
    await expect(page.locator("[data-s-jd]"), "J1: expected: New need opens").toBeVisible();
    state.keyBoxes += await keyBoxCount();
  });

  await step("J1#5", async () => {
    expect(typeof app.startCopy, `J1#5: needs the runner part L2: ${L2_WORDS}`).toBe("function");
    const casesDir = path.join(copy, "ai-steps", "read-need", "cases");
    const files = existsSync(casesDir) ? readdirSync(casesDir).sort() : [];
    expect(files.length > 0, "J1: expected: the found fields marked in the text; the name of the need filled").toBe(
      true
    );
    const raw = readFileSync(path.join(casesDir, files[0]), "utf8");
    let jobText = raw;
    try {
      const doc = JSON.parse(raw);
      jobText =
        doc.input?.needText ??
        doc.input?.text ??
        doc.input?.jobText ??
        doc.text ??
        doc.jobText ??
        (typeof doc.input === "string" ? doc.input : raw);
    } catch {
      /* a plain text case */
    }
    // New need is one page. The client window holds the client cards [data-s-client="<name>"], the request window the open requests of the
    // sample CRM [data-s-req] ("A request" [data-s-tab="crm"]); the job text box [data-s-jd] and the title [data-s-title] are on the page.
    const msg5 = "J1: expected: the found fields marked in the text; the name of the need filled";
    await expect(page.locator("[data-s-hl] mark"), msg5).toHaveCount(0);
    await page.locator('[data-s-tab="crm"]').click();
    for (const title of ["Data engineer", "Site works manager"]) {
      await expect(page.locator("[data-s-req]").filter({ hasText: title }), msg5).toBeVisible();
    }
    await page.locator("[data-s-done]").click();
    await page.locator('[data-s-pick="client"]').click();
    const card = page.locator('[data-s-client="Brivane Group"]');
    await expect(card, msg5).toBeVisible();
    await card.click();
    await page.locator("[data-s-done]").click();
    await page.locator("[data-s-jd]").fill(jobText);
    await expect(
      page.locator("[data-s-hl] mark").first(),
      "J1: expected: the found fields marked in the text; the name of the need filled"
    ).toBeVisible();
    const nameBox = page.locator("[data-s-title]");
    await expect(
      nameBox,
      "J1: expected: the found fields marked in the text; the name of the need filled"
    ).not.toHaveValue("");
    state.needName = await nameBox.inputValue();
    expect(
      jobText.toLowerCase(),
      "J1: expected: the found fields marked in the text; the name of the need filled"
    ).toContain(state.needName.toLowerCase());
    state.keyBoxes += await keyBoxCount();
  });

  await step("J1#6", async () => {
    expect(typeof app.startCopy, `J1#6: needs the runner part L2: ${L2_WORDS}`).toBe("function");
    const needsNow = async () => (await dbOf().sql("select value from app_state where key = 'x.needs'"))[0]?.value;
    const listOf = v => {
      const d = v && typeof v === "object" && "d" in v ? v.d : v;
      return Array.isArray(d) ? d : (d?.needs ?? d?.items ?? []);
    };
    await expect
      .poll(async () => listOf(await needsNow()).length, {
        message: `J1: expected: "The need is created"; the first search runs on the sample people search`
      })
      .toBe(1);
    const needsBefore = await needsNow();
    // a run is the key RUN_KEY_RE of server/app/routes/v3/people-run.ts; its people documents (<run>.p0, ...) are not runs
    const runsBefore = (
      await dbOf().sql("select count(*)::int as n from app_state where key ~ '^@server/people-run\\.[a-z0-9-]+$'")
    )[0].n;
    // The criteria are in their windows. "Read the text" first; the sample line in the screen's words (ai-badge.ts:11).
    await page.getByRole("button", { name: "Read the text" }).click();
    await page.locator('[data-s-open="assess"]').click();
    await expect(
      page.getByText(/^Sample answer/).first(),
      `J1: expected: "The need is created"; the first search runs on the sample people search`
    ).toBeVisible();
    // Canned answers describe a different job. Choose the criteria as a recruiter would.
    await expect(page.locator("[data-s-w]")).toHaveCount(0);
    // the "+" of a group opens the window of criteria; a question of the call is written on its own line of the list
    for (const [group, text] of [
      ["Important", "Project delivery"],
      ["Nice to have", "Mentoring colleagues"]
    ]) {
      await page.getByRole("button", { name: `Add to ${group}` }).click();
      await page.locator("[data-owntop]").click();
      await page.locator('[data-cr-win] [data-fid="name"]').fill(text);
      await page.locator("[data-cr-save]").click();
    }
    await page.getByRole("button", { name: "Add to Ask on a call" }).click();
    await page.locator("[data-s-cname]").filter({ hasText: "New question" }).click();
    await page.getByRole("textbox", { name: "Criterion" }).fill("Notice period");
    await page.keyboard.press("Tab");
    await page.getByRole("checkbox", { name: /a no fails/ }).check();
    await expect(page.locator("[data-s-w]")).toHaveCount(2);
    const weights = await page
      .locator("[data-s-w]")
      .evaluateAll(els => els.map(e => Number(e.getAttribute("aria-valuenow"))));
    expect(
      weights.reduce((a, b) => a + b, 0),
      `J1: expected: "The need is created"; the first search runs on the sample people search`
    ).toBe(100);
    await page.locator("[data-s-done]").click();
    // the sample answer writes no search: a Boolean is written by hand, then "Launch" [data-s-launch] makes the need and opens its page
    await page.locator('[data-s-open="search"]').click();
    await page.getByRole("dialog").getByText("Boolean", { exact: true }).click();
    await page.locator("[data-s-bool]").fill("Manager");
    await page.locator("[data-s-done]").click();
    await page.locator("[data-s-launch]").click();
    await expect(
      page.getByText(/created and saved/),
      `J1: expected: "The need is created"; the first search runs on the sample people search`
    ).toBeVisible();
    state.keyBoxes += await keyBoxCount();
    // the page is loaded again while its first run is still read: the page of the need reads it on
    await page.reload();
    await expect
      .poll(
        async () =>
          JSON.stringify((await dbOf().sql("select value from app_state where key = 'x.searches'"))[0]?.value ?? {}),
        { message: "J1: expected: the first search runs on the sample people search", timeout: 20_000 }
      )
      .toMatch(/"runIn": ?true/);
    await page.getByRole("tab", { name: /^People/ }).click();
    // the list of people says which search brought each one: the small mark beside the name, in its tip and to a screen reader
    await expect(
      page.getByRole("img", { name: /^Found by .*sample people search/i }).first(),
      `J1: expected: "The need is created"; the first search runs on the sample people search`
    ).toBeVisible();
    await expect
      .poll(async () => listOf(await needsNow()).length, {
        message: `J1: expected: "The need is created"; the first search runs on the sample people search`
      })
      .toBe(2); // the page's store writes a moment after the change: read until it has
    const after = listOf(await needsNow());
    // a need of x.needs keeps its name in "need" and its criteria in "cr": { ids, so (the scored ones), S: { w: weight by id } } (sample/state/x.needs.json)
    // "Read the text" gives the need the title of the reading when the person typed none (screen-newneed.ts readJd): the new need is the one not there before
    const had = new Set(listOf(needsBefore).map(n => n.uid ?? n.need));
    const mine = after.find(n => !had.has(n.uid ?? n.need));
    expect(mine, `J1: expected: "The need is created"; the first search runs on the sample people search`).toBeTruthy();
    state.needName = mine.need ?? mine.name ?? mine.title;
    expect(mine.callQuestions).toEqual(["Must-have · Notice period"]);
    const crit = mine.criteria ?? mine.spec?.criteria ?? [];
    const w = mine.cr?.S?.w ?? {};
    const total = crit.length
      ? crit.reduce((a, c) => a + Number(c.weight ?? 0), 0)
      : (mine.cr?.so ?? Object.keys(w)).reduce((a, id) => a + Number(w[id] ?? 0), 0);
    expect(total, `J1: expected: "The need is created"; the first search runs on the sample people search`).toBe(100);
    await expect
      .poll(
        async () =>
          JSON.stringify((await dbOf().sql("select value from app_state where key = 'x.searches'"))[0]?.value ?? {}),
        { message: `J1: expected: "The need is created"; the first search runs on the sample people search` }
      )
      .toContain(state.needName);
    await expect
      .poll(
        async () =>
          (
            await dbOf().sql("select count(*)::int as n from app_state where key ~ '^@server/people-run\\.[a-z0-9-]+$'")
          )[0].n,
        { message: `J1: expected: "The need is created"; the first search runs on the sample people search` }
      )
      .toBe(runsBefore + 1);
  });

  await step("J1#7", async () => {
    expect(typeof app.startCopy, `J1#7: needs the runner part L2: ${L2_WORDS}`).toBe("function");
    const msg = "J1: expected: the people of the new need, not scored without an AI; no step asked for a key";
    // "Launch" opened the page of the need. It draws its table with one row [data-t-row] per person
    // (public/app/ui/table/table.tsx); the funnel text "Sourced / Selected / Contacted" is drawn above it (probe: out/probe-dumps/o01-need.json).
    await expect(page.getByText(state.needName).locator("visible=true").first(), msg).toBeVisible();
    await page
      .locator("[data-s-tab]")
      .filter({ hasText: /People/ })
      .first()
      .click();
    await expect(
      page
        .getByText(/Sourced/)
        .locator("visible=true")
        .first(),
      msg
    ).toBeVisible();
    await expect(page.locator("[data-t-row]:visible").first(), msg).toBeVisible();
    const heads = await page.locator('[data-tp="people"] thead th').allTextContents();
    const col = heads.findIndex(h => /score/i.test(h));
    expect(col >= 0, msg).toBe(true);
    // a new installation has no AI connected: nobody has a score, and the cell says why; no number is made up
    const cells = await page.locator(`[data-t-row]:visible > td:nth-child(${col + 1})`).allTextContents();
    expect(cells.length > 0 && cells.every(c => c.trim() === "–"), msg).toBe(true);
    await expect(page.locator("[data-t-row]:visible [data-noscore]").first(), msg).toHaveAttribute(
      "data-tip",
      /Connect one/
    );
    state.keyBoxes += await keyBoxCount();
    expect(state.keyBoxes, msg).toBe(0);
    // the Searches page counts the people the first run put in the need: the search's own line, the same number as the need's table
    // its people join a page at a time: read once the run is marked as joined
    await expect
      .poll(
        async () =>
          (
            await dbOf().sql(
              "select count(*)::int as n from app_state where key = 'x.searches' and value::text ~ '\"runIn\": ?true'"
            )
          )[0].n,
        { message: msg, timeout: 20_000 }
      )
      .toBe(1);
    const inTable = await page.locator("[data-t-row]:visible").count();
    await page.goto(new URL("/app/ui/index.html?view=o01-searches", page.url()).href);
    /* the old address opens the open need's Searches tab, with that need's own search */
    await page.locator("#view [data-sx-item]").first().click();
    await expect(
      page.locator("#view [data-sx-card] [data-sx-run='all'] small"),
      "J1: expected: the need's search counts its people"
    ).toHaveText(`${inTable} ${inTable === 1 ? "person" : "people"}`);
    await dbOf().close();
  });
});
