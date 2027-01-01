/* J25: Know everything about one client.
   Written before sign-in exists: today no one is signed in, the state routes answer 401 and the CRM copy routes are not read,
   so the Clients list draws its own sample and the planted client is not in it (J25#1 is red). Every locator carries its source line. */
import { openSearch } from "../lib/views.ts";
import { test, expect, step } from "../lib/journey.ts";

// LOC-BEGIN
const LOC = {
  sideTitle: { sel: '.side [data-go="o01-clients"]', src: "public/app/ui/shell", screen: "o01-home", pre: [] },
  page: { sel: "#view .cls", src: "public/app/ui/clients/clients.tsx", screen: "o01-clients", pre: [] },
  strip: { sel: "#view .cls .ms-head", src: "public/app/ui/clients/clients.tsx", screen: "o01-clients", pre: [] },
  findBox: { sel: "[data-t-q]", src: "public/app/ui/table/find.tsx", screen: "o01-clients", pre: [] },
  rows: { sel: "#view .cls tr[data-t-row]", src: "public/app/ui/table/grid.tsx", screen: "o01-clients", pre: [] },
  rowName: {
    sel: "#view .cls tr[data-t-row] .ms-open",
    src: "public/app/ui/clients/clients.tsx",
    screen: "o01-clients",
    pre: []
  },
  panel: {
    sel: "aside.cls-side",
    src: "public/app/ui/clients/panel.tsx",
    screen: "o01-clients",
    pre: ["key:ClickFirstRow"]
  },
  panelNewNeed: {
    sel: "aside.cls-side [data-cls-newneed]",
    src: "public/app/ui/clients/panel.tsx",
    screen: "o01-clients",
    pre: ["key:ClickFirstRow"]
  },
  panelOpenPage: {
    sel: "aside.cls-side [data-cls-page]",
    src: "public/app/ui/clients/panel.tsx",
    screen: "o01-clients",
    pre: ["key:ClickFirstRow"]
  },
  clientName: { sel: "[data-cl2-name]", src: "public/app/ui/client/client.tsx", screen: "o01-client", pre: [] },
  idCard: {
    sel: "#view .cl-page .cl-id",
    src: "public/app/ui/client/client.tsx",
    screen: "o01-client",
    pre: []
  },
  newNeedBtn: { sel: "[data-cl2-newneed]", src: "public/app/ui/screen-client.ts", screen: "o01-client", pre: [] },
  menuTabs: {
    sel: "[role=tab][data-cl2-tab]",
    src: "public/app/ui/client/client.tsx",
    screen: "o01-client",
    pre: []
  },
  tabNeeds: {
    sel: '[role=tab][data-cl2-tab="needs"]',
    src: "public/app/ui/client/client.tsx",
    screen: "o01-client",
    pre: []
  },
  tabTeams: {
    sel: '[role=tab][data-cl2-tab="teams"]',
    src: "public/app/ui/client/client.tsx",
    screen: "o01-client",
    pre: []
  },
  tabActivity: {
    sel: '[role=tab][data-cl2-tab="activity"]',
    src: "public/app/ui/client/client.tsx",
    screen: "o01-client",
    pre: []
  },
  tabContacts: {
    sel: '[role=tab][data-cl2-tab="contacts"]',
    src: "public/app/ui/client/client.tsx",
    screen: "o01-client",
    pre: []
  },
  panelBody: {
    sel: "[data-cl2-panel]",
    src: "public/app/ui/client/client.tsx",
    screen: "o01-client",
    pre: []
  },
  tileRelationship: {
    sel: '[data-cl2-tile="relationship"]',
    src: "public/app/ui/client/overview.tsx",
    screen: "o01-client",
    pre: []
  },
  tileAcceptance: {
    sel: '.ms-fig:has([data-cl2-tile="acceptance"])',
    src: "public/app/ui/client/overview.tsx",
    screen: "o01-client",
    pre: []
  },
  tilePlaced: {
    sel: '.ms-fig:has([data-cl2-tile="placed"])',
    src: "public/app/ui/client/overview.tsx",
    screen: "o01-client",
    pre: []
  },
  contactsCard: {
    sel: '[data-cl2-card="contacts"]',
    src: "public/app/ui/client/rail.tsx",
    screen: "o01-client",
    pre: []
  },
  contactsFold: {
    sel: '[data-cl2-card="contacts"] [data-cl2-fold]',
    src: "public/app/ui/client/rail.tsx",
    screen: "o01-client",
    pre: []
  },
  contactsExpand: {
    sel: '[data-cl2-card="contacts"] [data-cl2-expand]',
    src: "public/app/ui/client/rail.tsx",
    screen: "o01-client",
    pre: []
  },
  contactRows: { sel: "[data-cl-contact]", src: "public/app/ui/client/contacts.tsx", screen: "o01-client", pre: [] },
  contactFind: { sel: "[data-cl-find]", src: "public/app/ui/client/parts.tsx", screen: "o01-client", pre: [] },
  tabOverview: {
    sel: '[role=tab][data-cl2-tab="overview"]',
    src: "public/app/ui/client/client.tsx",
    screen: "o01-client",
    pre: []
  },
  newNeedClientPicked: {
    sel: '[data-s-pick="client"]',
    src: "public/app/ui/newneed/props.tsx",
    screen: "o01-newneed",
    pre: ["[data-cl2-newneed]"]
  },
  tabStoredHome: {
    sel: "app_state: the open tab of the Client page",
    src: "not stored: the tab stays in the address (public/app/ui/screen-client.ts:10): listed",
    screen: "none",
    pre: []
  },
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
// every wait for a screen element is inside an expect() with the row's message (rule T14), also the one before a click or a fill
const go = async loc => {
  await expect(loc, MSG).toBeVisible();
  await loc.click();
};
const put = async (loc, text) => {
  await expect(loc, MSG).toBeVisible();
  await loc.fill(text);
};

test("J25: Know everything about one client", async ({ page, app, ids, plant }) => {
  const roster = plant.roster().people;
  const n = ids.next();
  const names = { a: "Brivane Group", b: "Ibervane NV", c: "Kadenwyck Foods SA" }; // sample/invented-names.json
  const manager = `invented-manager-${n}`;
  const stamp = "2026-11-20T09:00:00Z";
  // the database holds other rows of these client names (another plant, or the seeded state): they go first, so one row shows per client
  await plant.clearClients([names.a, names.b, names.c]);
  // plant at the head: the CRM copy (tables of server/app/migrations/sql/0007_documents_crm_copy.up.sql); the integers of a state are the connector's own
  await plant.rows("crm_company", [
    {
      crm_id: `${n}1`,
      name: names.a,
      state: 1,
      town: "Ghent",
      expertise_area: "Software",
      main_manager_id: manager,
      name_search: names.a.toLowerCase()
    },
    {
      crm_id: `${n}2`,
      name: names.b,
      state: 1,
      town: "Antwerp",
      expertise_area: "Software",
      main_manager_id: manager,
      name_search: names.b.toLowerCase()
    },
    {
      crm_id: `${n}3`,
      name: names.c,
      state: 1,
      town: "Leuven",
      expertise_area: "Food",
      main_manager_id: manager,
      name_search: names.c.toLowerCase()
    }
  ]);
  // the Teams tab lists the teams the contacts state (crm_contact.department: server/app/crm-copy/read/client.ts:64)
  const contacts = Array.from({ length: 7 }, (_, i) => ({
    crm_id: `${n}${10 + i}`,
    company_id: `${n}1`,
    first_name: roster[i].firstName,
    last_name: roster[i].lastName,
    role: "Invented contact",
    department: "Data platform",
    email: `contact${i}@example.com`,
    state: 1,
    main_manager_id: manager
  }));
  await plant.rows("crm_contact", contacts);
  await plant.rows("crm_opportunity", [
    {
      crm_id: `${n}20`,
      title: "Data engineer",
      state: 1,
      company_id: `${n}1`,
      main_manager_id: manager,
      active_positionings: 5
    },
    {
      crm_id: `${n}21`,
      title: "Backend developer",
      state: 1,
      company_id: `${n}1`,
      main_manager_id: manager,
      active_positionings: 2
    }
  ]);
  // placed now: an accepted proposal (state 2) whose mission ends after today (server/app/crm-copy/read/client.ts:72): the first one
  const inSixtyDays = new Date(Date.now() + 60 * 864e5).toISOString().slice(0, 10);
  await plant.rows(
    "crm_positioning",
    [1, 2, 3, 4, 5].map(k => ({
      crm_id: `${n}3${k}`,
      person_id: `candidate:${n}${k}`,
      opportunity_id: `${n}20`,
      state: k <= 2 ? 2 : k === 3 ? 3 : 1,
      ...(k === 1 ? { end_date: inSixtyDays } : {})
    }))
  );
  await plant.rows("crm_action", [
    {
      crm_id: `${n}40`,
      type_of: 1,
      about_kind: "company",
      about_id: `${n}1`,
      company_id: `${n}1`,
      body: "Invented call about the data platform",
      action_date: stamp,
      main_manager_id: manager
    }
  ]);
  const me = { n: "Ilse Marvent", i: "IM", me: true, ind: [], rev: 0, rep: 0, int: 0 };
  const need = (i, title) => ({
    need: title,
    client: names.a,
    found: 10,
    new: 0,
    kept: 2,
    contacted: 4,
    replied: 1,
    interview: 0,
    last_run: "today 07:00",
    state: "running",
    own: [me],
    closes: "11 December",
    team: "Data platform",
    mine: true,
    clientTeam: "Data platform",
    submitted: 0,
    i,
    g: i,
    domain: "brivane-group.example",
    week: 1,
    tone: "ink",
    col: "#0078d7"
  });
  // the criteria and weights of the team Data platform, kept with its needs as the page stores them (plant.criteria)
  const crit = [
    ["c1", "Data pipelines", 50],
    ["c2", "Cloud platforms", 30],
    ["c3", "Mentoring", 20]
  ].map(([id, name, w]) => ({
    id,
    name,
    must: false,
    w,
    def: `${name} (invented definition)`,
    assess: [`Read ${name} (invented rule)`],
    keys: []
  }));
  const needs = await plant.criteria(
    [need(0, "Data engineer"), need(1, "Backend developer")].map(x => ({ ...x, crit }))
  );
  await plant.doc("x.needs", needs); // N1 and N2 (plant.doc writes the page's own envelope, its version read from the page)
  await plant.doc("x.inbox", {
    c: {
      dragos: {
        unread: false,
        own: 0,
        status: "waiting",
        snooze: null,
        archived: false,
        need: 0,
        added: false,
        person: 3,
        replies: []
      }
    }
  });

  await step("J25#1", async () => {
    MSG = "J25: expected: the client is in the list";
    if (typeof app.signIn === "function") await app.signIn(page, "R1");
    else await page.goto("/app/ui/index.html");
    await go(at(page, "sideTitle"));
    await expect(at(page, "strip"), MSG).toBeVisible();
    await openSearch(page);
    await expect(at(page, "findBox"), "J25: expected: the client is in the list (the search)").toBeVisible();
    await expect(at(page, "rows").filter({ hasText: names.a }), MSG).toHaveCount(1);
    // a column no client has a value in waits for its first one: no client here has an owner
    await expect(
      at(page, "page").locator("thead").getByText("Owner", { exact: true }),
      "J25: expected: the client is in the list (no owner anywhere: no column of owners)"
    ).toHaveCount(0);
    for (const h of ["Relation", "Open needs", "With the client", "Placed", "Last contact"])
      await expect(
        at(page, "page").locator("thead").getByText(h, { exact: true }).first(),
        "J25: expected: the client is in the list (column " + h + ")"
      ).toBeVisible();
    const count = await at(page, "rows").count();
    await expect(
      at(page, "strip"),
      "J25: expected: the client is in the list (the count equals the rows)"
    ).toContainText(String(count));
    await expect(
      at(page, "panel"),
      "J25: expected: the client opens beside the list (absent before the click)"
    ).toHaveCount(0);
    await go(at(page, "rowName").filter({ hasText: names.a }));
    await expect(at(page, "panel"), "J25: expected: the client opens beside the list").toHaveCount(1);
    await expect(at(page, "panel"), "J25: expected: the client opens beside the list (its name)").toContainText(
      names.a
    );
  });

  await step("J25#2", async () => {
    MSG = "J25: expected: the Client page opens";
    await expect(at(page, "panel"), "J25: expected: the Client page opens (sector and town)").toContainText("Ghent");
    await expect(at(page, "panelNewNeed"), "J25: expected: the Client page opens (New need)").toBeVisible();
    await expect(at(page, "clientName"), "J25: expected: the Client page opens (absent before the click)").toHaveCount(
      0
    );
    await go(at(page, "panelOpenPage"));
    await expect(at(page, "clientName").first(), MSG).toContainText(names.a);
    await expect(at(page, "idCard"), "J25: expected: the Client page opens (the town)").toContainText("Ghent");
    // J and K go to the next and the previous client of the list
    const title = at(page, "clientName").first();
    await page.keyboard.press("j");
    await expect(title, "J25: expected: the Client page opens (J: the next client)").not.toContainText(names.a);
    await page.keyboard.press("k");
    await expect(title, "J25: expected: the Client page opens (K: back)").toContainText(names.a);
  });

  await step("J25#3", async () => {
    MSG = "J25: expected: the tab opens";
    await expect(at(page, "idCard"), "J25: expected: the tab opens (left: the client with New need)").toContainText(
      names.a
    );
    await expect(at(page, "menuTabs"), "J25: expected: the tab opens (the tabs as a menu)").toHaveCount(9);
    // signed J25.3: the Overview with the tiles Relationship, Acceptance, Placed now (screen-client.ts:197-200); placed now equals the list's row (compare M2)
    await expect(page.locator("#view"), "J25: expected: the tab opens (the tile Relationship)").toContainText(
      "Relationship"
    );
    await expect(
      at(page, "tileAcceptance"),
      "J25: expected: the tab opens (accepted 2 of sent 5, compare with the list)"
    ).toContainText("2");
    await expect(at(page, "tilePlaced"), "J25: expected: the tab opens (placed now 1)").toContainText("1");
    await expect(
      at(page, "tabNeeds"),
      "J25: expected: the tab opens (absent before the click: the Needs tab is not open)"
    ).toHaveAttribute("aria-selected", "false");
    await go(at(page, "tabNeeds"));
    await expect(at(page, "panelBody"), MSG).toContainText("Data engineer");
  });

  await step("J25#4", async () => {
    MSG = "J25: expected: the open tab is kept";
    // each line stands once: as many lines as the tab counts
    await go(at(page, "tabActivity"));
    await expect(at(page, "panelBody").locator("[data-cl-month] li"), MSG).toHaveCount(
      Number(/\d+/.exec(await at(page, "tabActivity").innerText())?.[0])
    );
    for (const k of ["tabActivity", "tabContacts"]) {
      await go(at(page, k));
      await expect(
        at(page, "panelBody"),
        "J25: expected: the open tab is kept (each tab shows its content)"
      ).toBeVisible();
    }
    await go(at(page, "tabNeeds"));
    await expect(at(page, "panelBody"), "J25: expected: the open tab is kept (Needs: N1 and N2)").toContainText(
      "Backend developer"
    );
    await go(at(page, "tabTeams"));
    await expect(
      at(page, "panelBody"),
      "J25: expected: the open tab is kept (Teams: Data platform with who decides and its weights)"
    ).toContainText("Data platform");
    await page.reload();
    await expect(at(page, "tabTeams"), MSG).toHaveAttribute("aria-selected", "true");
    // the plan names a stored document for the open tab; the settled data map says it is not stored (the address keeps it): the address is read
    expect(
      new URL(page.url()).searchParams.get("tab"),
      "J25: expected: the open tab is kept (the address names the tab, after a reload)"
    ).toBe("teams");
  });

  await step("J25#5", async () => {
    MSG = "J25: expected: every line of the card";
    await go(at(page, "tabOverview"));
    const lines = at(page, "contactsCard").locator("[data-cl2-row]");
    await expect(lines, "J25: expected: every line of the card (3 lines before the unfold)").toHaveCount(3);
    await go(at(page, "contactsFold"));
    await expect(lines, MSG).toHaveCount(7);
    await expect(at(page, "contactsCard"), "J25: expected: every line of the card (Show less)").toContainText(
      "Show less"
    );
  });

  await step("J25#6", async () => {
    MSG = "J25: expected: every contact with a search";
    await go(at(page, "contactsExpand"));
    await expect(at(page, "tabContacts"), MSG).toHaveAttribute("aria-selected", "true");
    await expect(at(page, "contactRows"), MSG).toHaveCount(7);
    await expect(at(page, "contactFind"), "J25: expected: every contact with a search (a find field)").toBeVisible();
    await expect(at(page, "clientName").first(), MSG).toContainText(names.a);
  });

  await step("J25#7", async () => {
    MSG = "J25: expected: the client and team filled";
    await go(at(page, "tabTeams"));
    await go(page.locator('[data-cl-teamneed="Data platform"]'));
    await expect(at(page, "newNeedClientPicked"), MSG).toContainText(names.a);
    await expect(
      page.locator('[data-s-pick="team"]'),
      "J25: expected: the client and team filled (the team)"
    ).toContainText("Data platform");
    // the window of the client says the weights the team starts from, the same as on the Teams tab
    await go(page.locator('[data-s-pick="client"]'));
    await expect(
      page.locator(".nn-ws"),
      "J25: expected: the client and team filled (the team's weights: Data pipelines 50%)"
    ).toContainText("Data pipelines 50%");
    await expect(page.locator('[data-s-team="Data platform"]'), MSG).toBeVisible();
  });
});
