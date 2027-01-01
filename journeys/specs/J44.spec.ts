/* J44: two people write on the same need at the same time. Each one adds a note while the page of the other has not seen it yet: after
   a reload both notes are there, for both of them. Real mode, an invented need, two recruiters (R1 and R2) in two browsers. */
import { expect, step, test } from "../lib/journey.ts";
import { openNeed as fromNeeds } from "../lib/pages.ts";
import { partsOf } from "../lib/typed.ts";

const CLIENT = "Brivane Group"; // sample/invented-names.json
const NEED = "Invented role one";
const HOME = "/app/ui/index.html";
const [FIRST, SECOND] = [
  "The client prefers Ghent (invented note, first)",
  "Start in March at the earliest (invented note, second)"
];

type Page = import("@playwright/test").Page;

/* the page is loaded again and the need entered from the Needs list, as a person does: entered by its address, the page loads its files
   in another order, and a fault of that order would not show */
async function enter(p: Page, tab: "brief" | "notes" = "notes") {
  await p.goto(HOME);
  await fromNeeds(p, NEED, tab);
}

test("J44: Two people write on one need", async ({ page, app }: { page: Page; app?: unknown }) => {
  const { signIn, plant } = partsOf(app);
  page.setDefaultTimeout(15_000);
  await plant.resetPageDocs();
  await plant.clearClients([CLIENT]);
  await plant.doc("x.needs", [{ id: 1440001, need: NEED, client: CLIENT, people: [], invented: true }]);
  await signIn(page, "R1");
  const elsewhere = await page
    .context()
    .browser()
    ?.newContext({ baseURL: new URL(page.url()).origin });
  const other = await elsewhere?.newPage();
  if (!elsewhere || !other) throw new Error("J44: a second browser could not be opened");
  other.setDefaultTimeout(15_000);
  await signIn(other, "R2");
  const notes = (p: Page) => p.locator("[data-s-note]");
  const write = async (p: Page, text: string) => {
    await p.locator("[data-s-notein]").fill(text);
    await p.locator("[data-s-noteadd]").click();
    await expect(notes(p).filter({ hasText: text }), "J44: expected: the note appears for its writer").toHaveCount(1);
    await p.evaluate(() => window.moonshine.AppStore.flush());
  };

  await step("J44#1", async () => {
    for (const p of [page, other]) {
      await enter(p);
      await expect(p.locator("[data-s-notein]"), "J44: expected: the notes of the need open").toBeVisible();
    }
    await write(page, FIRST);
    /* the second person's page has not read the first note: it writes on what it knew */
    await expect(notes(other), "J44: expected: the second page has not seen the first note yet").toHaveCount(0);
    await write(other, SECOND);
  });

  await step("J44#2", async () => {
    for (const p of [page, other]) {
      await enter(p);
      await expect(notes(p), "J44: expected: both notes are kept, for both people").toHaveCount(2);
      await expect(notes(p).filter({ hasText: FIRST }), "J44: expected: the first note stays").toHaveCount(1);
      await expect(notes(p).filter({ hasText: SECOND }), "J44: expected: the second note stays").toHaveCount(1);
    }
  });
  await elsewhere.close();
  await plant.close();
});

/* The files of a need: what the older version kept is listed and can be worked on, a recording is added by its link, and a file
   dropped or pasted on the need's page joins its files. */
const NEED_ID = 1440002;
async function openNeed(page: Page, app: unknown, tab: "brief" | "notes", blocks: unknown[] = []) {
  const { signIn, plant } = partsOf(app);
  page.setDefaultTimeout(15_000);
  await plant.resetPageDocs();
  await plant.clearClients([CLIENT]);
  await plant.doc("x.needs", [{ id: NEED_ID, need: NEED, client: CLIENT, people: [], invented: true }]);
  await signIn(page, "R1");
  await enter(page, "brief");
  /* what an older version kept is written into the need's document, as that version wrote it */
  await page.evaluate(
    async ([key, blocks]) => {
      const { AppStore } = window.moonshine,
        d = AppStore.get(key, () => ({ blocks: [], notes: [], files: [] }), 1);
      Object.assign(d, { blocks });
      AppStore.save(key);
      await AppStore.flush();
    },
    [`needdoc.${NEED_ID}`, blocks] as const
  );
  await page.locator(`#view [data-s-tab="${tab}"]`).click();
  return plant;
}
/* where the notes column and its cards stand */
/* read once the opening movement of the page has ended */
/* where the parts of the tab stand once the page is at rest: the tab slides in a frame after the press, so the places are read
   until six frames in a row give the same ones */
const places = (p: Page) =>
  p.locator(".nt-main, .nt-main > *").evaluateAll(async all => {
    const read = () =>
      all.map(e => {
        const r = e.getBoundingClientRect();
        return [r.x, r.y, r.width, r.height];
      });
    let last = read();
    for (let same = 0, frames = 0; same < 6 && frames < 240; frames++) {
      await new Promise(requestAnimationFrame);
      const now = read();
      same = String(now) === String(last) ? same + 1 : 0;
      last = now;
    }
    return last;
  });
const saved = (p: Page) => p.evaluate(() => window.moonshine.AppStore.flush());
/* a file as a drag or the clipboard carries it */
const send = (p: Page, kind: "drop" | "paste", name: string) =>
  p.evaluate(
    ([kind, name]) => {
      const data = new DataTransfer();
      data.items.add(new File(["invented words"], name, { type: "text/plain" }));
      const at = document.querySelector("#view h1") ?? document.body;
      if (kind === "paste")
        return void at.dispatchEvent(
          new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: data })
        );
      for (const type of ["dragenter", "dragover"])
        at.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: data }));
    },
    [kind, name] as const
  );
const drop = (p: Page) =>
  p.evaluate(() => {
    const data = new DataTransfer();
    data.items.add(new File(["invented words"], "dropped.txt", { type: "text/plain" }));
    const at = document.querySelector("#view h1") ?? document.body;
    at.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: data }));
  });

test("J44: A recording kept by the need is read and worked on", async ({
  page,
  app
}: {
  page: Page;
  app?: unknown;
}) => {
  const plant = await openNeed(page, app, "notes", [
    {
      id: "r1",
      t: "rec",
      title: "Invented first call",
      link: "https://example.com/invented-call",
      date: "2 December",
      len: "25",
      summary: "Invented summary of the call",
      todos: [{ x: "Invented action point", c: false }]
    }
  ]);
  await step(
    "J44#3",
    "reads a recording an older version kept, ticks its action point and changes its summary",
    async () => {
      const line = page.locator('[data-nt-recording="r1"]');
      await expect(line, "J44: expected: the recording stands under Files with its date and length").toContainText(
        /Invented first call.*2 December.*25 min/s
      );
      const before = await places(page);
      await line.click();
      const open = page.locator("[data-nt-player]");
      await expect(open.locator('[data-nt-f="summary"]'), "J44: expected: the recording opens").toBeVisible();
      expect(await places(page), "J44: expected: nothing moves under the window").toEqual(before);
      await expect(open.locator('[data-nt-f="summary"]')).toHaveValue("Invented summary of the call");
      await open.getByRole("checkbox", { name: "Done" }).click();
      await open.locator('[data-nt-f="summary"]').fill("Invented summary, changed");
      await saved(page);
      await enter(page);
      await page.locator('[data-nt-recording="r1"]').click();
      await expect(open.getByRole("checkbox", { name: "Done" }), "J44: expected: the tick is kept").toBeChecked();
      await expect(open.locator('[data-nt-f="summary"]')).toHaveValue("Invented summary, changed");
    }
  );
  await plant.close();
});

test("J44: A recording is added by its link", async ({ page, app }: { page: Page; app?: unknown }) => {
  const plant = await openNeed(page, app, "notes");
  await step("J44#4", "adds a recording by its link, with a title and an action point", async () => {
    const before = await places(page),
      field = page.locator('[data-nt-f="link"]'),
      ask = async () => {
        await page.locator("[data-nt-attach]").click();
        await page.locator('[data-nt-from="link"]').click();
      };
    await ask();
    await expect(field, "J44: expected: the link is asked in the files card").toBeFocused();
    expect(await places(page), "J44: expected: nothing moves when the field opens").toEqual(before);
    await field.press("Escape");
    await expect(field, "J44: expected: Escape closes the field").toHaveCount(0);
    await ask();
    await field.fill("https://example.com/invented-second-call");
    await field.press("Enter");
    await expect(page.locator("[data-nt-recording]"), "J44: expected: Enter adds the recording").toHaveCount(1);
    expect(await places(page), "J44: expected: nothing moves when the recording is added").toEqual(before);
    await page.locator("[data-nt-recording]").click();
    const open = page.locator("[data-nt-player]");
    await open.locator('[data-nt-f="title"]').fill("Invented second call");
    await open.locator("[data-nt-addpoint]").click();
    await open.locator("[data-nt-point]").fill("Send the invented offer");
    await open.locator("[data-nt-point]").press("Enter");
    await page.keyboard.type("Ask for the invented dates");
    await saved(page);
    await enter(page);
    const line = page.locator("[data-nt-recording]");
    await expect(line, "J44: expected: the recording is kept").toContainText("Invented second call");
    await line.click();
    await expect(open.locator("[data-nt-point]").first()).toHaveValue("Send the invented offer");
    await expect(
      open.locator("[data-nt-point]").nth(1),
      "J44: expected: Enter goes to the new action point"
    ).toHaveValue("Ask for the invented dates");
  });
  await plant.close();
});

test("J44: A file dropped or pasted on the need joins its files", async ({
  page,
  app
}: {
  page: Page;
  app?: unknown;
}) => {
  const plant = await openNeed(page, app, "brief");
  await step("J44#5", "drops a file on the need's page and pastes another; both are in its files", async () => {
    await send(page, "drop", "dropped.txt");
    await expect(page.locator("[data-nt-dropping]"), "J44: expected: the page says where the file goes").toContainText(
      "Drop to add to this need"
    );
    await drop(page);
    await send(page, "paste", "pasted.txt");
    await page.locator('#view [data-s-tab="notes"]').click();
    await expect(page.locator("[data-nt-file]")).toHaveCount(2);
    await saved(page);
    await enter(page);
    for (const name of ["dropped.txt", "pasted.txt"])
      await expect(
        page.locator("[data-nt-file]").filter({ hasText: name }),
        `J44: expected: ${name} is kept`
      ).toHaveCount(1);
  });
  await plant.close();
});

test("J44: A note's recording opens in a window over the page", async ({
  page,
  app
}: {
  page: Page;
  app?: unknown;
}) => {
  const plant = await openNeed(page, app, "brief");
  await page.evaluate(async key => {
    const { AppStore } = window.moonshine,
      d = AppStore.get(key, () => ({ blocks: [], notes: [], files: [] }), 1);
    Object.assign(d, {
      notes: [
        {
          id: "n1",
          who: "Invented Person",
          at: new Date().toISOString(),
          text: "Invented call",
          tag: "",
          recorder: true,
          link: "https://example.com/invented.mp3",
          todos: [{ x: "Invented next step", c: false }]
        }
      ]
    });
    AppStore.save(key);
    await AppStore.flush();
  }, `needdoc.${NEED_ID}`);
  await page.locator('[data-s-tab="notes"]').click();
  await step("J44#6", "opens the recording of a note in a window, ticks its action point and closes it", async () => {
    const before = await places(page);
    await page.locator("[data-nt-rec]").click();
    const window_ = page.locator("dialog.ned-window[open]");
    await expect(window_, "J44: expected: a window over the page").toContainText("Invented next step");
    expect(await places(page), "J44: expected: nothing moves under the window").toEqual(before);
    await window_.getByRole("checkbox", { name: "Done" }).click();
    await expect(window_.getByRole("checkbox", { name: "Done" })).toBeChecked();
    await page.keyboard.press("Escape");
    await expect(page.locator(".ned-v"), "J44: expected: Escape closes it").toHaveCount(0);
    await expect(page.locator("[data-nt-task]").first()).toHaveAttribute("aria-checked", "true");
  });
  await plant.close();
});

test("J44: Everything written on a need is kept", async ({ page, app }: { page: Page; app?: unknown }) => {
  const plant = await openNeed(page, app, "notes");
  /* writes, then loads the page again and reads it back */
  const kept = async (write: () => Promise<void>, read: () => Promise<void>) => {
    await write();
    await saved(page);
    await enter(page);
    await read();
  };
  const note = page.locator("[data-s-note]").filter({ hasText: "Invented note kept" }),
    task = page.locator("[data-nt-task]").filter({ hasText: "Invented task kept" }),
    file = page.locator("[data-nt-file]").filter({ hasText: "kept.txt" }),
    line = page.locator("[data-nt-recording]"),
    window_ = page.locator("[data-nt-player]");

  await step(
    "J44#7",
    "writes a note, a task, a tick, a file and a recording, and reads each back after a load",
    async () => {
      await kept(
        async () => {
          await page.locator("[data-s-notein]").fill("Invented note kept");
          await page.locator("[data-s-noteadd]").click();
          await expect(note).toHaveCount(1);
        },
        () => expect(note, "J44: expected: the note is kept").toHaveCount(1)
      );
      await kept(
        async () => {
          await page.locator('[data-nt-kind="task"]').click();
          await page.locator("[data-s-notein]").fill("Invented task kept");
          await page.locator("[data-s-noteadd]").click();
          await expect(task).toHaveCount(1);
        },
        () => expect(task, "J44: expected: the task is kept").toHaveCount(1)
      );
      await kept(
        async () => {
          await task.click();
          await expect(task).toHaveAttribute("aria-checked", "true");
        },
        () => expect(task, "J44: expected: the tick is kept").toHaveAttribute("aria-checked", "true")
      );
      await kept(
        async () => {
          await page
            .locator("[data-nt-filein]")
            .setInputFiles({ name: "kept.txt", mimeType: "text/plain", buffer: Buffer.from("invented words") });
          await expect(file).toHaveCount(1);
        },
        async () => {
          await expect(file, "J44: expected: the file is kept").toHaveCount(1);
          await file.click();
          await expect(page.locator(".ned-v"), "J44: expected: its content is kept").toContainText("invented words");
          await page.keyboard.press("Escape");
        }
      );
      await kept(
        async () => {
          await page.locator("[data-nt-attach]").click();
          await page.locator('[data-nt-from="link"]').click();
          await page.locator('[data-nt-f="link"]').fill("https://example.com/invented-kept-call");
          await page.locator('[data-nt-f="link"]').press("Enter");
          await expect(line).toHaveCount(1);
        },
        () => expect(line, "J44: expected: the recording is kept").toHaveCount(1)
      );
      await kept(
        async () => {
          await line.click();
          await window_.locator("[data-nt-addpoint]").click();
          await window_.locator("[data-nt-point]").fill("Invented action point kept");
        },
        async () => {
          await line.click();
          await expect(window_.locator("[data-nt-point]"), "J44: expected: the action point is kept").toHaveValue(
            "Invented action point kept"
          );
        }
      );
    }
  );
  await plant.close();
});
