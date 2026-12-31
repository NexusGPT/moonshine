/* J14 · Read the full profile of a person.
   Signed in: R1 (L3); current need N1 "Data engineer" at Brivane Group, ranked P01 to P10 (the ten invented people of sample/roster.json, in order).
   Planted at the head: P04 (score 80) in sequence S1 with 2 steps done, stopped on his reply in x.inbox; two team notes on P04 by R2;
   P04 not in the CRM; readings of P04 with two marked passages for "Data pipelines". Everything is invented.
   Red first today: J14#1, "J14: expected: Person in a need opens" (no person is signed in; the page draws its own sample need).

   Differences from the plan:
     J14#4  signed 9 December 2026: the screen's sample line "AI not reached: sample shown" (profile/messages.tsx).
     J14#5  data home: a note on a person is in the document ui.person, field notes (screen-person.ts:27); the row names the table note.
     J14#6  signed 9 December 2026: "Moonshine would create this candidate record" (profile/crm.tsx);
            the head shows the button "CRM record" (profile/person.tsx) and the table column "In CRM".
   31 December: the old page of a person in a need is gone. The panel's "Full profile" opens the page of a person with the need around
   it: the score and its criteria are the tab Match, the messages the tab Activity, the CRM record a card of Overview, the next person
   is said in a toast, and the need is opened from the Needs page.
   This step needs a runner part the plan lists as lacking: J14#4 (L9).

   The block between LOC-BEGIN and LOC-END is read by the locator probe (out/probe, not committed): entry =
   [kind, value, "<file>|<token>", screen, built]. built false = of a part not built yet. */

import { crmWord } from "../lib/crm-word.ts";
import { expect, step, test } from "../lib/journey.ts";
import { productName } from "../lib/product-name.ts";

const CRM_WORD = crmWord(process.cwd()); // the CRM product's word, found at run time (journeys/lib/crm-word.ts); never written here

/*LOC-BEGIN*/
const LOC: { [name: string]: [string, string, string, string, boolean] } = {
  sbNeed: ["css", '.side a[data-go="o01-needs"]', "frame|o01-needs", "home", true],
  needCard: ["css", '[data-s-need]:has-text("Data engineer")', "needs/cover.tsx|data-s-need", "needs", true],
  tabPeople: ["css", '[data-s-tab="people"]', "screen-need.ts|data-s-tab", "need", true],
  tableRow: ["css", '[data-tp="people"] [data-t-row]', "screen-need.ts|data-t-row", "need-people", true],
  rowName: ["css", ".ms-open", "screen-need.ts|who", "need-people", true],
  rowInCrm: ["css", "[data-s-incrm]", "need/cells.tsx|data-s-incrm", "need-people", true],
  ring: ["css", ".ring b", "screen-need.ts|ring", "need-people", true],
  panel: ["css", "aside.pp-side", "person/panel.tsx|pp-side", "need-panel", true],
  panelPlace: ["css", "aside.pp-side [data-ms-place]", "person/panel.tsx|data-ms-place", "need-panel", true],
  expand: ["css", "aside.pp-side [data-pp-full]", "person/panel.tsx|data-pp-full", "need-panel", true],
  who: ["css", ".ms-screen.pg [data-pf-who]", "person/view/head.tsx|data-pf-who", "profile", true],
  scoreCard: ["css", "[data-pf-score]", "person/view/match.tsx|data-pf-score", "profile", true],
  tabScore: ["css", '[data-pn-tab="match"]', "person/person.tsx|data-pn-tab", "profile", true],
  tabActivity: ["css", '[data-pn-tab="activity"]', "person/person.tsx|data-pn-tab", "profile", true],
  tabOverview: ["css", '[data-pn-tab="overview"]', "person/person.tsx|data-pn-tab", "profile", true],
  tabNotes: ["css", '[data-pn-tab="notes"]', "person/person.tsx|data-pn-tab", "profile", true],
  stepRow: ["css", "[data-sb-step]", "person/view/match.tsx|data-sb-step", "profile", true],
  critOpen: ["css", "[data-pn-main] [data-sb-open]", "person/view/match.tsx|data-sb-open", "profile", true],
  see: ["css", "[data-pn-main] [data-pf-pick]", "person/view/match.tsx|data-pf-pick", "profile", true],
  markClear: ["css", "[data-pf-mb] [data-pf-pick]", "profile/profile.tsx|data-pf-mb", "profile", true],
  hit: ["css", "[data-pf-profile] [data-pf-hit]", "profile/profile.tsx|data-pf-hit", "profile", true],
  hits: ["css", "[data-pf-hits]", "profile/profile.tsx|data-pf-hits", "profile", true],
  hitNext: ["css", '[data-pf-hitnav="1"]', "profile/profile.tsx|data-pf-hitnav", "profile", true],
  mustLine: ["text", "Must have2 of 2", "person/view/match.tsx|Must have", "profile", true],
  draft: ["css", "[data-pf-draft]", "profile/messages.tsx|data-pf-draft", "profile-messages", true],
  write: ["css", "[data-pf-write]", "profile/messages.tsx|data-pf-write", "profile-messages", true],
  sampleLine: [
    "text",
    "AI not reached: sample shown",
    "profile/messages.tsx|AI not reached: sample shown",
    "profile-messages",
    true
  ], // the profile's own sample line (the plan writes "Sample answer: no AI is connected")
  send: ["css", "[data-pf-send]", "profile/messages.tsx|data-pf-send", "profile-messages", true],
  dryMsg: ["css", "[data-pn-main] [data-ib-dry]", "profile/messages.tsx|data-ib-dry", "profile-messages", true],
  dryText: ["text", "Practice, not sent", "profile/talk.ts|Practice, not sent", "profile-messages", true],
  noteBox: ["css", "[data-pn-note]", "person/view/tabs.tsx|data-pn-note", "profile-notes", true],
  noteAdd: ["css", "[data-pn-addnote]", "person/view/tabs.tsx|data-pn-addnote", "profile-notes", true],
  crmWould: [
    "text",
    productName() + " would create this candidate record",
    "profile/crm.tsx|would create this candidate record",
    "profile-crm",
    true
  ],
  crmAdd: ["css", "[data-pn-main] [data-pf-crm]", "profile/crm.tsx|data-pf-crm", "profile-crm", true],
  inCrm: ["text", "History in the CRM", "profile/crm.tsx|History in the CRM", "profile-crm", true], // the CRM card of the person in the CRM
  nextToast: ["text", "Next person:", "person/walk.ts|Next person", "profile", true],
  select: ["css", "[data-pf-select]", "person/view/decide.tsx|data-pf-select", "profile", true],
  skip: ["css", "[data-pf-skip]", "person/view/decide.tsx|data-pf-skip", "profile", true],
  journalCalls: ["css", "app.journal.calls", "runner part L9", "runner", false]
};
/*LOC-END*/

const M = (n, t) => `J14: expected: ${t}`;
const NEED = "Data engineer",
  CLIENT = "Brivane Group";
const SCORES = [91, 87, 84, 80, 76, 71, 65, 65, 52, 47];
const NOTE = "Asked for a call on Tuesday";
/* P04's picture: an address that leads nowhere, answered by the test itself with one dot */
const FACE = "https://faces.example.test/p04.gif";

async function plantHead({ plant, ids }) {
  const people = plant.roster().people.slice(0, 10);
  const n1 = ids.next(),
    seq = ids.next(),
    thread = ids.next();
  /* The criteria as the page stores them (plant.criteria), confirmed. What the AI found is planted with each person (plant.found), with the
     line it quotes: P01 to P03 meet all three scored criteria (100), P04 "Data pipelines" and "Cloud platforms" (50 + 30 = 80), the others less. */
  const crit = (id, name, w, must) => ({ id, name, must: !!must, w, def: `${name} (invented definition)` });
  const need = {
    id: n1,
    need: NEED,
    client: CLIENT,
    clientTeam: "Data platform",
    invented: true,
    added: people.map(p => p.id),
    own: [{ n: "Ilse Marvent", i: "IM", me: true }],
    critOK: { at: "2026-12-01T09:00:00Z", by: "Ilse Marvent" },
    crit: [
      crit("m1", "Python in production", 0, true),
      crit("m2", "Works in Dutch", 0, true),
      crit("c1", "Data pipelines", 50, false),
      crit("c2", "Cloud platforms", 30, false),
      crit("c3", "Mentoring", 20, false)
    ]
  };
  const p4 = people[3];
  const aboutOf = i =>
    i === 3
      ? "Built data pipelines for two teams in Python (invented). Moved a data pipeline to production on a cloud platform; works in Dutch (invented)."
      : i < 3
        ? "Python and Dutch; pipeline work on a cloud platform; mentoring of juniors (invented)."
        : i < 6
          ? "Python and Dutch; pipeline work; mentoring of juniors (invented)."
          : "Python and Dutch; pipeline work (invented).";
  await plant.doc("x.needs", await plant.criteria([need]));
  /* the sample agency's found people (x.found.<k>, sample/state/x.found.0.json) would join the planted need in the place of
     the sample need: N1's people are the ten planted ones only */
  await plant.sql("delete from app_state where key = 'x.found' or key like 'x.found.%'");
  await plant.data({
    invented: true,
    people: people.map((p, i) => ({
      id: p.id,
      name: p.name,
      headline: p.headline,
      email: p.email,
      ...(i === 3 ? { picture: FACE } : {}),
      score: SCORES[i],
      stage: i === 3 ? "Replied" : "Sourced",
      kept: i === 3,
      bo: false, // P04 kept and stopped on the reply (the stage keys: words.ts:39-40; app.ts:31)
      about: aboutOf(i),
      /* the two team notes on P04 where the Person page reads and writes them: p.pf[<place of the need>].notes in "data"
       (person-notes.ts), each { t, at, by: { userId, email } } */
      ...(i === 3
        ? {
            pf: {
              0: {
                st: null,
                out: false,
                seq: null,
                bo: false,
                draft: null,
                sent: [],
                act: [],
                notes: [
                  {
                    t: "Spoke with him in 2025 for another role (invented note)",
                    at: "2026-12-02T10:05:00Z",
                    by: { userId: null, email: "jodie@example.com" }
                  },
                  {
                    t: "Dutch to check before we present (invented note)",
                    at: "2026-12-03T10:05:00Z",
                    by: { userId: null, email: "jodie@example.com" }
                  }
                ]
              }
            }
          }
        : {}),
      evaluation: plant.found(
        {
          m1: "met",
          m2: "met",
          c1: "met",
          c2: i < 4 ? "met" : "not_met",
          c3: i !== 3 && i < 6 ? "met" : "not_met"
        },
        i === 3 ? { c1: "Built data pipelines for two teams; Moved a data pipeline to production" } : {}
      )
    }))
  });
  await plant.doc("x.inbox", {
    [p4.id]: {
      id: thread,
      need: n1,
      seq: { id: seq, name: "Data engineer first contact", done: 2, stoppedOnReply: true },
      replies: [{ from: p4.name, text: "Thanks, I am open to a call next week", at: "2026-12-08T09:00:00Z" }],
      draft: null,
      dry: []
    }
  });
  await plant.doc("ui.person", {
    notes: {
      [p4.id]: [
        {
          by: "Jodie Varn",
          text: "Spoke with him in 2025 for another role (invented note)",
          at: "2026-12-02T10:05:00Z"
        },
        { by: "Jodie Varn", text: "Dutch to check before we present (invented note)", at: "2026-12-03T10:05:00Z" }
      ]
    }
  });
  return { n1, people, p4, thread };
}

test("J14: Read the full profile of a person", async ({ page, app, ids, plant }) => {
  const head = await plantHead({ plant, ids });
  const L = k => (LOC[k][0] === "css" ? page.locator(LOC[k][1]) : page.getByText(LOC[k][1]));
  const stored = async key => (await plant.sql("select value from app_state where key = $1", [key]))[0]?.value;
  const stages = async () => Object.fromEntries(((await stored("data"))?.d?.people ?? []).map(p => [p.id, p.stage]));
  const name4 = head.p4.name,
    name5 = head.people[4].name;
  let tableScore4 = 0,
    stagesAtHead: Awaited<ReturnType<typeof stages>> | null = null;

  await page.route(FACE, r =>
    r.fulfill({
      contentType: "image/gif",
      body: Buffer.from("R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==", "base64")
    })
  );
  /* the picture, loaded, inside one part of a screen */
  const face = (part: string) => page.locator(`${part} img[src="${FACE}"]`).first();
  if (typeof app.signIn === "function") await app.signIn(page, "R1");
  await page.goto("/app/ui/index.html");

  await step("J14#1", async () => {
    const m = M(1, "Person in a need opens");
    await expect(L("sbNeed"), m).toBeVisible();
    await L("sbNeed").click();
    await L("needCard").first().click();
    await L("tabPeople").click();
    await expect(L("tableRow"), m).toHaveCount(10);
    tableScore4 = Number(await L("tableRow").nth(3).locator(LOC.ring[1]).innerText());
    stagesAtHead = await stages();
    await expect(L("panel"), m).toHaveCount(0); // absent before the act
    await L("tableRow").nth(3).locator(LOC.rowName[1]).click(); // the fourth person of the table
    await expect(L("panel"), m).toBeVisible();
    await expect(L("panel"), m).toContainText(name4);
    await expect(face('[data-tp="people"]'), m + " (their picture in the need)").toBeVisible();
    await expect(face("aside.pp-side"), m + " (their picture on the panel)").toBeVisible();
    await expect(L("panelPlace"), m).toHaveText("4 of 10");
    await expect(L("who"), m).toHaveCount(0);
    await L("expand").click();
    await expect(L("who"), m).toHaveText(name4); // Person in a need for the planted person
    await expect(face(".ms-screen.pg"), m + " (their picture on the page)").toBeVisible();
  });

  await step("J14#2", async () => {
    const m = M(2, "the points of each criterion");
    await L("tabScore").click();
    await expect(L("scoreCard"), m).toContainText("80");
    expect(Number(tableScore4), m).toBe(80); // compare: the score ring equals the Need table
    await expect(L("scoreCard"), m).toContainText("Rank 4 of 10");
    await expect(L("mustLine"), m).toBeVisible();
    for (const t of [L("tabScore"), L("tabActivity"), L("tabOverview"), L("tabNotes")])
      await expect(t, m).toBeVisible();
    await expect(L("critOpen"), m).toHaveCount(3);
    const points = (await L("stepRow").allInnerTexts()).map(t =>
      Number((/(\d+(?:\.\d+)?) of \d+ points/.exec(t) || [])[1])
    );
    expect(points.length, m).toBe(3);
    expect(Math.round(points.reduce((a, b) => a + b, 0)), m).toBe(80); // the points add up to the score
    for (const t of await L("stepRow").allInnerTexts()) expect(t, m).toMatch(/of \d+ points/); // each says what it could give
  });

  await step("J14#3", async () => {
    const m = M(3, "the marks cleared");
    const crit = L("critOpen").filter({ hasText: "Data pipelines" });
    await expect(L("hit"), m).toHaveCount(0);
    await expect(crit, m).toHaveAttribute("aria-expanded", "true"); // every criterion of a short need stands open
    const see = page.locator("[data-mc]").filter({ hasText: "Data pipelines" }).locator("[data-pf-pick]");
    await expect(see, m).toBeVisible();
    await see.click(); // "Show in the profile": the passages are marked
    await expect(L("hit"), m).toHaveCount(2); // two passages marked in the profile
    await expect(L("hits"), m).toContainText("2 passages");
    await L("hitNext").click(); // "next passage" moves to the second
    await expect(L("hit").nth(1), m).toBeInViewport();
    await L("markClear").click(); // the marks are cleared (the cross of the mark bar)
    await expect(L("hit"), m).toHaveCount(0);
  });

  await step("J14#4", async () => {
    const m = M(4, "the reply shows as a dry run; nothing leaves (messaging connector, dry run)");
    expect(
      typeof app.journal?.calls,
      "J14#4: needs the runner part L9: a journal of the outside calls the server made during a step, per connector"
    ).toBe("function");
    await L("tabActivity").click();
    await expect(page.getByText("Thanks, I am open to a call next week"), m).toBeVisible(); // the reply that stopped the sequence
    await page.locator("[data-pf-answer]").click(); // "Answer" opens the reply under the message
    await expect(L("draft"), m).toBeVisible();
    await L("write").click(); // the AI step "write a message" drafts the reply
    await expect(L("sampleLine").first(), m).toBeVisible();
    await expect(L("dryMsg"), m).toHaveCount(0);
    await L("send").click();
    await expect(L("dryMsg"), m).toHaveCount(1);
    await expect(L("dryText").first(), m).toBeVisible();
    expect((await app.journal?.calls("messaging"))?.length, m).toBe(0); // the outside-call journal shows 0 sends (L9)
    await page.reload();
    await L("tabActivity").click();
    await expect(L("dryText").first(), m).toBeVisible();
    await expect.poll(async () => JSON.stringify(await stored("x.inbox")), { message: m }).toMatch(/dry/i); // data home: P04's thread with the dry-run message (read until the page's write has landed)
  });

  await step("J14#5", async () => {
    const m = M(5, "the note in the list");
    await L("tabNotes").click();
    await expect(page.getByText("Jodie Varn").first(), m).toBeVisible();
    await expect(page.getByText(NOTE), m).toHaveCount(0); // 2 notes before
    await L("noteBox").fill(NOTE);
    await L("noteAdd").click();
    await expect(page.getByText(NOTE), m).toBeVisible();
    await expect(page.getByText("Ilse Marvent").first(), m).toBeVisible(); // signed by R1
    // a note is changed, removed and taken back: nothing is lost
    const mine = page.locator("[data-pn-said]").filter({ hasText: NOTE });
    const act = async name => {
      await mine.hover();
      await mine.getByRole("button", { name: "Actions on this note" }).click();
      await page.locator(`[data-pn-act="${name}"]`).click();
    };
    await act("remove");
    await expect(mine, m).toHaveCount(0);
    await page.locator("#toast button").click();
    await expect(mine, m + " (taken back)").toHaveCount(1);
    await act("top");
    await expect(page.locator("[data-pn-said]").first(), m + " (moved to the top)").toContainText(NOTE);
    await page.reload();
    await L("tabNotes").click();
    await expect(page.getByText(NOTE), m).toBeVisible();
    await expect.poll(async () => JSON.stringify(await stored("ui.person")), { message: m }).toContain(NOTE); // data home (settled table): ui.person, field notes (read until the page's write has landed)
  });

  await step("J14#6", async () => {
    const m = M(6, 'the head shows the button "CRM record"; the table\'s column "In CRM" says so');
    await L("tabOverview").click();
    await expect(L("crmWould"), m).toBeVisible();
    await expect(L("inCrm"), m).toHaveCount(0);
    const answered = page.waitForResponse(r => r.url().endsWith("/crm/write") && r.request().method() === "POST");
    await L("crmAdd").click();
    await page.locator("[data-bw-write]").click(); // the window shows the record first; "Write" sends it
    // the CRM holds this person already: it names the record there, and no second one is made
    expect(await (await answered).json(), m).toMatchObject({ exists: true });
    await expect(L("inCrm").first(), m).toBeVisible();
    await page.reload();
    await L("tabOverview").click();
    await expect(L("inCrm").first(), m).toBeVisible(); // read back from the CRM connector, not the preview
    await expect(L("crmWould"), m).toHaveCount(0);
    const shown = (await page.locator("body").innerText()).toLowerCase();
    expect(shown.includes(CRM_WORD), m).toBe(false); // every word says "CRM", never the product's name (read at run time)
  });

  await step("J14#7", async () => {
    const m = M(7, "the Need page again");
    await expect(L("nextToast"), m).toHaveCount(0); // absent before the key
    await page.keyboard.press("j");
    await expect(L("nextToast").first(), m).toContainText("Next person: 5 of 10");
    await expect(L("who"), m).toHaveText(name5);
    await expect(L("select"), m).toBeVisible(); // S and X are only shown
    await expect(L("skip"), m).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(L("tableRow"), m).toHaveCount(10);
    /* compare with J14#6: the row's cell of the column "In CRM" holds the in-CRM mark ("In CRM", or "Since <year>" when the record
       has a date, screen-need.ts:696), never "Not in the CRM" */
    /* the column is not among those shown at the start: it is turned on from Columns */
    await page.locator("[data-mt-columns]").click();
    await page.locator('[data-mt-switch="crm"]').click();
    await page.keyboard.press("Escape");
    await expect(L("tableRow").nth(3).locator(LOC.rowInCrm[1]), m).toHaveCount(1); // a text check, as the row's: the column may sit past the table's right edge
    await expect(L("tableRow").nth(3), m).not.toContainText("Not in the CRM");
    await expect.poll(stages, { message: m }).toEqual(stagesAtHead); // J and Escape save nothing
    /* an answer in the panel of a need opens the next person; the message names who was answered, and its "Undo" goes back to them */
    await L("tableRow").nth(3).locator(LOC.rowName[1]).click();
    await expect(L("panel"), m).toContainText(name4);
    await L("panel").locator("[data-pf-maybe]").click();
    await expect(L("panel"), m).toContainText(name5);
    await expect(page.locator("#toast"), m).toContainText(name4.split(" ")[0]);
    await page.locator('#toast [data-act="undo"]').click();
    await expect(L("panel"), m).toContainText(name4);
    /* a second yes does nothing: P04 is past "Selected" and stays where they are, and the panel stays on them */
    const stood = await stages();
    await L("panel").locator("[data-pf-select]").click();
    await expect(page.locator("#toast"), m).toContainText("already");
    await page.evaluate(() => window.moonshine.AppStore.flush());
    await expect(L("panel"), m).toContainText(name4);
    expect(await stages(), m).toEqual(stood);
    await page.keyboard.press("Escape");
    await page.locator('.side a[data-go="o01-people"]').click();
    await expect(face(".pp [data-t-row]"), m + " (their picture on the list of People)").toBeVisible();
    /* a conversation with them, written as the Inbox keeps one */
    await page.goto("about:blank"); // the app is closed while the conversation is written, so it writes nothing over it
    const me = (await plant.sql("select id from member where name = $1", ["Ilse Marvent"]))[0]?.id,
      bo = (await stored("data"))?.d?.people?.find(x => x.id === head.p4.id)?.bo?.id; // added to the CRM in step 6
    await plant.doc("x.inbox", {
      c: {
        face: {
          unread: false,
          own: me,
          status: "waiting",
          snooze: null,
          archived: false,
          need: 0,
          added: false,
          replies: [],
          person: 3,
          who: bo ? `bo:${bo}` : `id:${head.p4.id}`,
          msgs: [{ by: "them", at: new Date().toISOString(), t: "Is the role in Ghent? (invented)" }]
        }
      }
    });
    await page.goto("/app/ui/index.html?view=o01-inbox");
    await expect(face(".v-o01-inbox"), m + " (their picture in the Inbox)").toBeVisible();
  });
});
