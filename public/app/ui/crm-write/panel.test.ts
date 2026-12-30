/* The window "Add to the CRM" as a recruiter reads it, for a CRM that names the fields it takes: what is shown and counted, and what it
   says when the CRM took somebody, had them already, refused the key or did not say. Invented data only.
   Run: node --test public/app/ui/crm-write/panel.test.ts */
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { emptyPage } from "../../../../scripts/lib/load-tsx.ts";
import type { Person } from "../../../../src/screen-types.ts";
import { start as startKit } from "../../_kit/app.ts";
import { O01COPY, start as startCopy } from "../copy.ts";
import { LINKS, recordKey } from "../crm-links.ts";
import { start as startStore } from "../store.ts";
import { start as startWords } from "../words.ts";

const window = emptyPage();
/* jsdom draws no dialog, and scrolls nowhere */
window.Element.prototype.scrollIntoView = () => {};
Object.assign(window.HTMLDialogElement.prototype, {
  showModal(this: HTMLDialogElement) {
    this.open = true;
  },
  close(this: HTMLDialogElement) {
    this.open = false;
  }
});
Object.assign(globalThis, { CustomEvent: window.CustomEvent });
history.replaceState(null, "", "/?nostore=1");
document.body.innerHTML = '<div id="app"></div>';
startWords();
startStore();
startKit();
startCopy();
const { AppCrmWrite, S, change, must, save, send, write } = await import("../crm-write.ts");

const TAKES = ["first", "last", "title", "company", "town", "country", "email", "linkedin"];
const LINKEDIN = "https://www.linkedin.com/in/inv-sam-example";
let fields: string[] | null = TAKES,
  answer: () => Response | Promise<Response> = () => Response.json({}),
  posts: {
    person: { linkedin: string | null; emails: string[] };
    fields: { [key: string]: string };
    leftOut: string[];
  }[] = [];
Object.assign(globalThis, {
  fetch: async (_: string, r: RequestInit) => {
    if (r.method === "GET") return Response.json({ mode: "real", enabled: true, reason: null, fields });
    posts.push(JSON.parse(String(r.body)));
    return answer();
  }
});
const settled = () => new Promise(r => setTimeout(r, 30));
const shown = () => document.querySelector("dialog")?.textContent ?? "";
const lines = () => [...document.querySelectorAll("dialog [data-f]")].map(l => l.getAttribute("data-f"));
async function open(more: Partial<Person> = {}) {
  const sam: Person = Object.assign(Object.create(null), {
    id: "web-1",
    name: "Sam Example",
    headline: "Planner",
    location: "Ghent, Belgium",
    linkedin: LINKEDIN,
    skills: ["Rail"],
    contact: { workEmail: "sam@example.com" },
    positions: [{ title: "Planner", company: "Invented Works", from: "2019", to: null }],
    ...more
  });
  AppCrmWrite.open(sam, { need: "Invented need" });
  await settled();
}
const written = async (a: typeof answer) => {
  answer = a;
  await write();
  await settled();
};
beforeEach(() => {
  fields = TAKES;
  posts = [];
});
afterEach(async () => {
  AppCrmWrite.close();
  await settled();
});

test("a CRM that names its fields: these are shown, counted and sent, and nothing is said of an owner", async () => {
  await open();
  assert.deepEqual(
    lines(),
    TAKES.filter(k => k !== "email" && k !== "linkedin")
      .filter(k => k !== "company")
      .concat("company", "email", "linkedin")
  );
  assert.match(shown(), /8 fields will be written/);
  assert.match(shown(), /Network profile/, "with a capital, when no network has a name");
  assert.doesNotMatch(shown(), /owner|Skills and background|Past roles|Source|Comment/i);
  await written(() => Response.json({ written: true, crmId: "701" }));
  assert.deepEqual(posts[0].fields, {
    first: "Sam",
    last: "Example",
    title: "Planner",
    company: "Invented Works",
    town: "Ghent",
    country: "Belgium",
    email: "sam@example.com",
    linkedin: LINKEDIN
  });
  assert.match(shown(), /Sam Example is in the CRM as record 701\. 8 fields written\./);
  assert.doesNotMatch(shown(), /owner/i);
});

test("the address left out is not written, and still goes with the person: the CRM is asked whether it knows them", async () => {
  await open();
  send(must("linkedin"), false);
  assert.match(shown(), /7 fields will be written/);
  await written(() => Response.json({ exists: true, crmId: "55" }, { status: 409 }));
  assert.deepEqual(
    [posts[0].person.linkedin, posts[0].fields.linkedin, posts[0].leftOut],
    [LINKEDIN, undefined, ["linkedin"]]
  );
  assert.match(shown(), /The CRM already holds Sam Example as record 55\. Nothing was written\./);
});

test("another person of the same mailbox: the window names whom the CRM has, and says where to tell them apart", async () => {
  await open();
  await written(() => Response.json({ exists: true, crmId: "55", key: null, name: "Cleo Marsh" }, { status: 409 }));
  assert.match(shown(), /The CRM knows Sam Example by an address of Cleo Marsh, record 55\. Nothing was written\./);
  assert.match(shown(), /Possible duplicates/);
  AppCrmWrite.close();
  await open();
  await written(() =>
    Response.json({ exists: true, crmId: "55", key: "candidate:55", name: "Sam B. Example" }, { status: 409 })
  );
  assert.match(shown(), /The CRM already holds Sam Example as record 55\. Nothing was written\./);
});

test("somebody of an imported file: the e-mail of their line is shown, written and looked for, and once saved they are in the CRM", async () => {
  const line = "candidate:file-0a1b2c3d-2",
    { person } = O01COPY;
  O01COPY.person = async id => ({ available: true, person: { id, emails: ["vera@example.com", "v@example.com"] } });
  await open({ id: line, bo: { id: line }, contact: {} });
  O01COPY.person = person;
  assert.match(shown(), /vera@example\.com/);
  await written(() => Response.json({ written: true, crmId: "701", key: "candidate:701" }));
  assert.deepEqual(
    [posts[0].fields.email, posts[0].person.emails],
    ["vera@example.com", ["vera@example.com", "v@example.com"]]
  );
  assert.equal(recordKey({ id: line, bo: { id: line } }), "candidate:701");
});

test("every e-mail the app knows of them goes along to look for them, the one left out and the one typed too; only a field is written", async () => {
  await open({
    email: "sam.first@example.com",
    contact: { workEmail: "sam@example.com", personalEmails: ["sam.home@example.com"] }
  });
  change(must("email"));
  S.text = "sam.typed@example.com";
  save();
  send(must("email"), false);
  assert.match(shown(), /Only these fields are written/, "more is sent than is written: the addresses to look by");
  await written(() => Response.json({ written: true, crmId: "701" }));
  assert.deepEqual([...posts[0].person.emails].sort(), [
    "sam.first@example.com",
    "sam.home@example.com",
    "sam.typed@example.com",
    "sam@example.com"
  ]);
  assert.deepEqual([posts[0].fields.email, posts[0].leftOut], [undefined, ["email"]]);
});

test("a saved person is their record on this page at once, before any other question to the server", async () => {
  for (const has of [
    () => Response.json({ written: true, crmId: "701", key: "candidate:701" }),
    () => Response.json({ exists: true, crmId: "701", key: "candidate:701" }, { status: 409 })
  ]) {
    LINKS.of = new Map();
    await open();
    answer = has;
    await write();
    assert.equal(recordKey({ id: "web-1" }), "candidate:701");
    AppCrmWrite.close();
  }
  LINKS.of = new Map();
  await open();
  await written(() => Response.json({ written: true, crmId: "701", key: null }));
  assert.equal(recordKey({ id: "web-1" }), "", "the copy could not keep them: no page says more than it knows");
});

test("an address that came from a file does not go to the CRM, neither as a field nor to look for them", async () => {
  await open({ linkedinFrom: "file" });
  await written(() => Response.json({ written: true, crmId: "701" }));
  assert.deepEqual([posts[0].person.linkedin, posts[0].fields.linkedin], [null, undefined]);
});

test("a record has a name: with both parts left out nothing can be written, and the window says why", async () => {
  await open();
  send(must("first"), false);
  assert.equal(document.querySelector("[data-bw-write]")?.getAttribute("aria-disabled") ?? "false", "false");
  send(must("last"), false);
  assert.match(shown(), /Send the first or the last name/);
  await written(() => Response.json({ written: true, crmId: "701" }));
  assert.equal(posts.length, 0);
});

test("a CRM that did not say: the person may have been saved, and nothing says that nothing was written", async () => {
  await open();
  for (const silent of [
    () => Response.json({ error: { message: "the CRM did not say whether it took the person" } }, { status: 503 }),
    () => new Response("", { status: 502 }),
    () => Promise.reject(new TypeError("no answer"))
  ]) {
    await written(silent);
    assert.match(shown(), /Sam Example may have been saved\./);
    assert.match(shown(), /looks for them in the CRM first/);
    assert.doesNotMatch(shown(), /Nothing was written/);
  }
  await written(() => Response.json({ error: { message: "the CRM asked to wait" }, written: false }, { status: 503 }));
  assert.match(shown(), /the CRM asked to wait\. Nothing was written/);
  assert.doesNotMatch(shown(), /may have been saved/);
});

test("a key that may not write: the permission is named, and no field is blamed", async () => {
  await open();
  await written(() =>
    Response.json(
      { error: { message: "the key needs one more permission: people.write" }, byKey: true },
      { status: 422 }
    )
  );
  assert.match(shown(), /the key needs one more permission: people\.write/);
  assert.match(shown(), /An administrator/);
  assert.doesNotMatch(shown(), /Change the/);
  assert.match(shown(), /Nothing was written/);
});

test("once the CRM has them, this page compares its people with the copy again, and the table of People is asked again", async () => {
  let told = 0;
  const hear = () => told++;
  document.addEventListener("app:imported", hear);
  for (const has of [
    () => Response.json({ written: true, crmId: "701" }),
    () => Response.json({ exists: true, crmId: "701" }, { status: 409 })
  ]) {
    await open();
    LINKS.key = "compared";
    let forgot = 0;
    const { forget } = O01COPY;
    O01COPY.forget = () => {
      forgot++;
      forget();
    };
    await written(has);
    O01COPY.forget = forget;
    assert.deepEqual([LINKS.key, forgot], ["", 1]);
    AppCrmWrite.close();
  }
  assert.equal(told, 2);
  await open();
  LINKS.key = "compared";
  await written(() => Response.json({ error: { message: "no" } }, { status: 422 }));
  assert.deepEqual([LINKS.key, told], ["compared", 2], "a refusal changes nothing");
  document.removeEventListener("app:imported", hear);
});

test("a CRM that names no field is offered what it always was, with the recruiter as owner", async () => {
  fields = null;
  await open();
  assert.ok(["source", "state", "comment", "skills", "role1"].every(k => lines().includes(k)));
  assert.ok(!lines().includes("company") && !lines().includes("linkedin"));
  assert.match(shown(), /Owner in the CRM/);
  await written(() => Response.json({ written: true, crmId: "cand-1" }));
  assert.match(shown(), /as candidate cand-1\. \d+ fields written, with you as owner\./);
  assert.equal(S.phase, "written");
});
