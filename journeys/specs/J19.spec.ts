/* J19: Read the team dashboard.
   Signed in as L1; the Dashboard reads the planted needs, their added people and the conversations of x.inbox.
   Every locator carries its source line. */
import { test, expect, step } from "../lib/journey.ts";
import { scriptOf } from "../../scripts/lib/module-as-script.ts";

// LOC-BEGIN
const HM = "public/app/ui/home/";
const LOC = {
  needsFigure: { sel: '[data-hm-fig="need"] .v b', src: `${HM}tile.tsx`, screen: "o01-home", pre: [] },
  repliesFigure: { sel: '[data-hm-fig="rep"] .v b', src: `${HM}tile.tsx`, screen: "o01-home", pre: [] },
  stage: { sel: "[data-hm-stage]", src: `${HM}tile.tsx`, screen: "o01-home", pre: [] },
  selected: { sel: '[data-hm-stage="1"] [data-x="s1"]', src: `${HM}tile.tsx`, screen: "o01-home", pre: [] },
  turn: { sel: "[data-hm-tile=tn]", src: `${HM}turn.tsx`, screen: "o01-home", pre: [] },
  who: { sel: "[data-hm-who]", src: `${HM}home.tsx`, screen: "o01-home", pre: [] },
  client: { sel: "[data-s-client]", src: `${HM}home.tsx`, screen: "o01-home", pre: [] },
  needRows: { sel: "[data-hm-needs] [data-s-open]", src: `${HM}needs-tile.tsx`, screen: "o01-home", pre: [] },
  weekly: { sel: "[data-hm-tile=wk] .s7 b", src: `${HM}tile.tsx`, screen: "o01-home", pre: [] },
  oneWeek: { sel: '[data-hm-tile=wk] [data-hm-weeks="1"]', src: `${HM}tile.tsx`, screen: "o01-home", pre: [] },
  edit: { sel: "[data-hm-editbtn]", src: `${HM}home.tsx`, screen: "o01-home", pre: [] },
  save: { sel: "[data-hm-save]", src: `${HM}home.tsx`, screen: "o01-home", pre: ["[data-hm-editbtn]"] },
  cancel: { sel: "[data-hm-cancel]", src: `${HM}home.tsx`, screen: "o01-home", pre: ["[data-hm-editbtn]"] },
  removeNeeds: {
    sel: '[data-hm-tile=nd] [data-hm-tool="kill"]',
    src: `${HM}board.tsx`,
    screen: "o01-home",
    pre: ["[data-hm-editbtn]"]
  },
  needsTile: { sel: "[data-hm-tile=nd]", src: `${HM}board.tsx`, screen: "o01-home", pre: [] },
  signInNotBuilt: {
    sel: "app.signIn",
    src: "not built: sign-in (runner part L3)",
    screen: "none",
    pre: []
  }
};
// LOC-END
const at = (page, k) => page.locator(LOC[k].sel);
let MSG = "";
// every wait for a screen element is inside an expect() with the row's message (rule T14), also the one before a click
const go = async loc => {
  await expect(loc, MSG).toBeVisible();
  await loc.click();
};

/* The people document in the shape of the page's own sample file. P01 and P02 are Selected (kept) in N1; the other eight are to review. */
function plantedData(roster) {
  const win: { DATA?: object; DATA_VERSION?: number } = {};
  new Function("window", scriptOf(new URL("../../public/app/_data/data.ts", import.meta.url)))(win);
  const D = JSON.parse(JSON.stringify(win.DATA));
  D.need = { ...D.need, title: "Data engineer", client: "Brivane Group", unit: "Data platform" };
  const SCORES = [91, 87, 84, 80, 76, 71, 65, 65, 52, 47];
  D.people = roster.slice(0, 10).map((r, i) => {
    const p = D.people[i];
    return {
      ...p,
      id: r.id,
      name: r.name,
      short: r.name,
      headline: r.headline,
      current: `${r.headline} at ${r.company}`,
      initials: r.firstName[0] + r.lastName[0],
      positions: [{ ...p.positions[0], title: r.headline, company: r.company, to: "now" }],
      score: SCORES[i],
      rank: i + 1,
      stage: i < 2 ? "Selected" : null,
      kept: i < 2,
      source: "Invented sample profile",
      src: i === 4 ? "crm" : "found"
    }; /* P05 came from the CRM, the others from the people search */
  });
  return { v: win.DATA_VERSION || 1, d: D };
}
const needOf = (i, need, client, own, f) => ({
  need,
  client,
  found: 0,
  new: 0,
  kept: 0,
  contacted: 0,
  replied: 0,
  interview: 0,
  last_run: "today 07:00",
  state: "running",
  own: [own],
  closes: "",
  team: "Data platform",
  mine: true,
  clientTeam: "Data platform",
  submitted: 0,
  i,
  g: i,
  domain: `${client.toLowerCase().replace(/\W+/g, "-")}.example`,
  week: 0,
  tone: "ink",
  col: "#0078d7",
  ...f
});

test("J19: Read the team dashboard", async ({ page, app, ids, plant }) => {
  const roster = plant.roster().people;
  const n = ids.next();
  const r1 = { n: "Ilse Marvent", i: "IM", ind: [], rev: 0, rep: 0, int: 0 },
    r2 = { n: "Jodie Varn", i: "JV", ind: [], rev: 0, rep: 0, int: 0 };
  const D = plantedData(roster).d;
  /* P02 was found three weeks ago and selected yesterday: Home counts the day of the choice */
  D.people[1].o01on = { "0": { 1: new Date(Date.now() - 864e5).toISOString() } };
  await plant.data({ invented: true, people: D.people });
  /* stages over N1 (Selected P01, P02), N2 (Selected P05), N3 (none selected); this week: P01 from the people search, P05 from the CRM.
     The people of a need are its added entries { id, s } (s: the step, 1 Selected), as People and the person page store them (screen-need.ts addedOf). */
  /* each add carries its date (x.found ← J1.2: when the person was found): P01 and P05 this week, the others three weeks ago */
  const ago = days => new Date(Date.now() - days * 864e5).toISOString();
  const add = (ids: number[], sel: number[], week: number[] = []) =>
    ids.map(k => ({ id: roster[k].id, s: sel.includes(k) ? 1 : 0, at: week.includes(k) ? ago(1) : ago(21) }));
  await plant.doc("x.needs", [
    needOf(0, "Data engineer", "Brivane Group", r1, {
      found: 10,
      kept: 2,
      week: 1,
      own: [r1],
      added: add([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], [0, 1], [0])
    }),
    needOf(1, "Backend developer", "Brivane Group", r1, {
      found: 3,
      kept: 1,
      week: 1,
      own: [r1],
      added: add([4, 5, 6], [4], [4])
    }),
    needOf(2, "Product analyst", "Ibervane NV", r2, {
      found: 4,
      kept: 0,
      own: [r2],
      closes: "2026-12-01",
      added: add([6, 7, 8, 9], [])
    })
  ]);
  /* 2 replies waiting (P04, P06 on N1): two conversations started on the person (x.inbox made, by identity, real mode) whose status is waiting
     (screen-inbox.ts doc, madeAt and waitIds) */
  const c = person => ({
    unread: false,
    own: 0,
    status: "waiting",
    snooze: null,
    archived: false,
    need: 0,
    added: false,
    person,
    replies: []
  });
  const made = k => ({ id: `nt-${k}-li-0`, p: k, ch: "li", need: 0, who: `id:${roster[k].id}`, mode: "real" });
  /* P07's conversation waits too, on a colleague: it is not the reader's to answer, so no figure of Home holds it */
  await plant.doc("x.inbox", {
    c: { "nt-3-li-0": c(3), "nt-5-li-0": c(5), "nt-6-li-0": { ...c(6), own: "member-colleague" } },
    made: [made(3), made(5), made(6)]
  });
  await plant.doc("x.team", {
    teams: ["Data platform"],
    members: [
      ["m1", "Ilse Marvent", "IM"],
      ["m2", "Jodie Varn", "JV"],
      ["m3", "Bram Tollen", "BT"]
    ].map(([id, nm, i], k) => ({
      id,
      n: nm,
      i,
      role: k === 2 ? "Team lead" : "Member",
      team: "Data platform",
      active: true,
      target: 5,
      ind: [],
      kit: k
    })),
    invites: [],
    rules: { lim: { inv: 40, msg: 40, inm: 40, mail: 40 }, wait: 7, who: 1, free: 2, clients: null, back: [], why: {} },
    seq: n
  });
  const stages = async () =>
    (await at(page, "stage").evaluateAll(l => l.map(e => e.getAttribute("aria-label") || ""))).map(x =>
      Number(x.split(": ")[1])
    );

  await step("J19#1", async () => {
    MSG = "J19: expected: the team's figures on Home";
    if (typeof app.signIn === "function") await app.signIn(page, "L1");
    else await page.goto("/app/ui/index.html");
    await expect(at(page, "needsFigure"), `${MSG} (three open needs)`).toHaveText("3");
    await expect(at(page, "repliesFigure"), `${MSG} (2 replies wait)`).toHaveText("2");
    await expect.poll(async () => (await stages())[1], { message: MSG }).toBe(3);
    /* one number for what waits: the menu's, the figure's and the list's */
    await expect(page.locator(".side [data-go=o01-inbox] .cnt"), `${MSG} (the menu says 2)`).toHaveText("2");
    await expect(page.locator("[data-hm-reply]"), `${MSG} (2 replies listed)`).toHaveCount(2);
    await expect(at(page, "stage"), `${MSG} (the six steps)`).toHaveCount(6);
    await expect(
      at(page, "needRows").filter({ hasText: "late" }),
      `${MSG} (one need is past its closing day)`
    ).toHaveCount(1);
  });

  await step("J19#2", async () => {
    MSG = "J19: expected: the people behind the figure";
    const groups = at(page, "turn").locator(".sg7");
    await expect(groups, `${MSG} (not listed before the press)`).toHaveCount(0);
    await go(at(page, "selected"));
    await expect(groups, `${MSG} (need by need)`).toHaveCount(2);
    for (const [need, who] of [
      ["Data engineer", [0, 1]],
      ["Backend developer", [4]]
    ] as const) {
      const group = groups.filter({ hasText: need });
      await expect(group.locator(".pr7"), `${MSG} (${need})`).toHaveCount(who.length);
      for (const k of who) await expect(group, MSG).toContainText(roster[k].name);
    }
  });

  await step("J19#3", async () => {
    MSG = "J19: expected: the page again";
    await page.keyboard.press("Escape");
    await expect(at(page, "turn"), MSG).not.toContainText(roster[0].name);
  });

  await step("J19#4", async () => {
    MSG = "J19: expected: the needs of one member, then every need again";
    await go(at(page, "who"));
    await go(page.getByRole("menuitem", { name: "Ilse Marvent" }));
    await expect(at(page, "needRows"), `${MSG} (only N1 and N2)`).toHaveCount(2);
    await expect.poll(async () => (await stages())[1], { message: MSG }).toBe(3);
    await go(at(page, "who"));
    await go(page.getByRole("menuitem", { name: "All needs" }));
    await expect(at(page, "needRows"), `${MSG} (every need again)`).toHaveCount(3);
  });

  await step("J19#5", async () => {
    MSG = "J19: expected: the people selected, week by week";
    await expect(at(page, "weekly"), `${MSG} (P01, P02 and P05)`).toHaveText("3");
    await go(at(page, "oneWeek"));
    await expect(at(page, "weekly"), `${MSG} (all three this week)`).toHaveText("3");
    /* where they came from: two from the people search, P05 from the CRM */
    await go(at(page, "edit"));
    await page.locator("[data-hm-tile=wk]").hover();
    await go(page.locator('[data-hm-tile=wk] [data-hm-tool="edit"]'));
    await go(page.locator('[data-hm-pick="by"]'));
    await go(page.getByRole("menuitem", { name: /Source/ }));
    /* one block for each person, under their source */
    const preview = page.locator("[data-hm-preview]");
    await expect(preview.locator('rect[data-t="source:People search"]'), `${MSG} (people search 2)`).toHaveCount(2);
    await expect(preview.locator('rect[data-t="source:CRM"]'), `${MSG} (CRM 1)`).toHaveCount(1);
    await go(page.locator("[data-hm-composer] [data-hm-cancel]"));
    await expect(preview, MSG).toHaveCount(0);
    /* the team's table, member by member: a lead counts every need, a member the ones they own */
    await go(page.getByRole("button", { name: "Add Team" }));
    const lines = page.locator("[data-hm-tile] .tm9 tbody tr"),
      foot = page.locator("[data-hm-tile] .tm9 tfoot td");
    /* name, needs, selected, waiting, interviews, then the week: messages, replies, interviews of the target */
    await expect(lines.filter({ hasText: "Ilse Marvent" }).locator("td"), MSG).toHaveText([
      "Ilse Marvent",
      "2",
      "3",
      "3",
      "0",
      "0",
      "0",
      "0",
      "–"
    ]);
    await expect(lines.filter({ hasText: "Jodie Varn" }).locator("td"), MSG).toHaveText([
      "Jodie Varn",
      "1",
      "0",
      "0",
      "0",
      "0",
      "0",
      "0",
      "–"
    ]);
    await expect(foot, `${MSG} (a need two members share counts once)`).toHaveText([
      "Team",
      "3",
      "3",
      "3",
      "0",
      "0",
      "0",
      "0",
      ""
    ]);
    /* the old charts are tiles to add: the people who joined the needs in the last eight weeks (10, 3 and 4), steps per day, sent this week */
    for (const name of ["People added", "Steps per day", "Sent this week"]) {
      await go(page.getByRole("button", { name: `Add ${name}` }));
      await expect(
        page.locator("[data-hm-tile]").filter({ has: page.getByRole("heading", { name }) }),
        MSG
      ).toHaveCount(1);
    }
    await expect(
      page
        .locator("[data-hm-tile]")
        .filter({ has: page.getByRole("heading", { name: "People added" }) })
        .locator("[data-hm-num]"),
      `${MSG} (17 joined a need)`
    ).toHaveText("17");
    await go(at(page, "cancel"));
  });

  await step("J19#6", async () => {
    MSG = "J19: expected: the figures of one client";
    await go(at(page, "client"));
    await go(page.getByRole("menuitem", { name: "Ibervane NV" }));
    await expect(at(page, "needRows"), MSG).toHaveCount(1);
    await expect(at(page, "needsFigure"), MSG).toHaveText("1");
    await expect.poll(async () => (await stages())[1], { message: MSG }).toBe(0);
  });

  await step("J19#7", async () => {
    MSG = "J19: expected: the client and the arranged page kept after a reload";
    /* Escape leaves Edit, and the list of figures goes with it */
    await go(at(page, "edit"));
    await expect(page.locator("[data-hm-library]"), MSG).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("[data-hm-library]"), MSG).toHaveCount(0);
    await go(at(page, "edit"));
    await at(page, "needsTile").hover();
    await go(at(page, "removeNeeds"));
    await expect(at(page, "needsTile"), MSG).toHaveCount(0);
    await go(at(page, "cancel"));
    await expect(at(page, "needsTile"), `${MSG} (Cancel puts it back)`).toHaveCount(1);
    await go(at(page, "edit"));
    await at(page, "needsTile").hover();
    await go(at(page, "removeNeeds"));
    await go(at(page, "save"));
    /* read until the page's write has landed (the store writes a moment after the change) */
    await expect
      .poll(async () => (await plant.sql("select value from app_state where key like '%ui.home%'"))[0]?.value.d ?? {}, {
        message: MSG
      })
      .toMatchObject({ client: "Ibervane NV" });
    await page.reload();
    await expect(at(page, "needsFigure"), MSG).toHaveText("1");
    await expect(at(page, "needsTile"), MSG).toHaveCount(0);
  });

  await step("J19#8", async () => {
    MSG = "J19: expected: the old Dashboard address opens Home, and a late need says so";
    await page.goto("/app/ui/index.html?view=o01-dash");
    await expect(at(page, "needsFigure"), MSG).toHaveText("1");
    await go(at(page, "edit"));
    await go(page.locator("[data-hm-reset]"));
    await go(at(page, "save"));
    const row = at(page, "needRows").filter({ hasText: "Product analyst" });
    await expect(row, MSG).toContainText("late");
    await go(row);
    await go(row);
    await expect(page.locator("#view"), MSG).toContainText("Closes 1 Dec");

    /* the team's week with figures in it: two members of the server with their own messaging account; Ilse sent two messages
       today and took one person of N1 to an interview (who therefore replied), Jodie sent one message */
    MSG = "J19: expected: the week of each member and of the team, as the Members page reads it";
    const teamRow = (await plant.sql("select id from team where not sample order by id limit 1"))[0];
    for (const [id, name, account] of [
      ["member-plant-r1", "Ilse Marvent", "acc-ilse"],
      ["member-plant-r2", "Jodie Varn", "acc-jodie"]
    ]) {
      await plant.sql(
        "insert into member (id, identity, identity_kind, name, unit, sample) values ($1, $2, 'nexus', $3, null, false)",
        [id, `${id}-identity`, name]
      );
      await plant.sql(
        "insert into membership (id, member_id, team_id, role, effective_from, sample) values ($1, $2, $3, 'member', current_date, false)",
        [`mem-${id}`, id, teamRow.id]
      );
      await plant.sql(
        "insert into connection (id, member_id, provider, product, provider_account_id, state, sample) values ($1, $2, 'linkedin', 'LinkedIn', $3, 'connected', false)",
        [`conn-${id}`, id, account]
      );
    }
    const now = new Date().toISOString(),
      people = plantedData(roster).d.people;
    people[0].o01on = { "0": { 4: now } };
    await plant.data({ invented: true, people });
    const needsNow = (await plant.sql("select value from app_state where key = 'x.needs'"))[0].value.d;
    needsNow[0].added[0].s = 4;
    await plant.doc("x.needs", needsNow);
    const sent = (account: string) => ({ ch: "msg", on: now, dry: false, account });
    await plant.doc("x.sequences", {
      list: [
        {
          id: "seq-week",
          name: "First contact",
          need: 0,
          own: [0],
          state: "active",
          people: 3,
          steps: [
            { ch: "msg", d: 0, b: "Hello {first}" },
            { ch: "msg", d: 7, b: "Again {first}" }
          ]
        }
      ],
      enrolled: { "seq-week": [roster[0].id, roster[1].id, roster[6].id] },
      runs: {
        "seq-week": {
          [roster[0].id]: { steps: { 0: sent("acc-ilse") } },
          [roster[1].id]: { steps: { 0: sent("acc-ilse") } },
          [roster[6].id]: { steps: { 0: sent("acc-jodie") } }
        }
      },
      tests: []
    });
    await page.goto("/app/ui/index.html");
    await go(at(page, "client"));
    await go(page.getByRole("menuitem", { name: "All clients" }));
    await go(at(page, "edit"));
    await go(page.getByRole("button", { name: "Add Team" }));
    await go(at(page, "save"));
    await page.reload();
    const lines = page.locator("[data-hm-tile] .tm9 tbody tr"),
      week = async row =>
        Promise.all(["sends", "replies", "week"].map(c => row.locator(`td[data-col="${c}"]`).innerText()));
    await expect
      .poll(() => week(lines.filter({ hasText: "Ilse Marvent" })), { message: MSG })
      .toEqual(["2", "1", "1 of 5"]);
    await expect
      .poll(() => week(lines.filter({ hasText: "Jodie Varn" })), { message: MSG })
      .toEqual(["1", "0", "0 of 5"]);
    const foot = page.locator("[data-hm-tile] .tm9 tfoot tr");
    /* a reply and an interview two owners share count once for the team */
    await expect.poll(() => week(foot), { message: MSG }).toEqual(["3", "1", "1 of 10"]);
    /* one interview of five fills a fifth of Ilse's bar; a lead has no target and no bar */
    await expect(lines.filter({ hasText: "Ilse Marvent" }).locator('td[data-col="week"] i'), MSG).toHaveAttribute(
      "style",
      "width: 20%;"
    );
    await expect(lines.filter({ hasText: "Bram Tollen" }).locator('td[data-col="week"] u'), MSG).toHaveCount(0);
  });
});
