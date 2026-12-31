/* Who is in the CRM, as every page says it: by their own record, or by the one they are linked to, as when a colleague just saved them.
   Invented data only. Run: node --test public/app/ui/crm-links.test.ts */
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { act, createElement, type FunctionComponent } from "react";
import { createRoot } from "react-dom/client";
import { emptyPage } from "../../../scripts/lib/load-tsx.ts";
import "./screen-need.ts"; /* first: the screens import each other */
import { start as startKit } from "../_kit/app.ts";
import { O01COPY, O01COPYMAKE, start as startCopy } from "./copy.ts";
import { shared } from "./shared.ts";
import { start as startStore } from "./store.ts";
import { start as startWords } from "./words.ts";

emptyPage();
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
history.replaceState(null, "", "/?nostore=1");
document.body.innerHTML = '<div id="app"></div>';
/* the parts of a page's object that a test needs */
const part = v => v;
const added: unknown[] = [];
Object.assign(shared, {
  O01: () => ({ real: true, needs: [], open: { i: 0 }, openNeeds: () => [], crm: { add: p => added.push(p) } })
});
startWords();
startStore();
startCopy();
startKit();
const RECORD = {
  id: "candidate:701",
  name: "Sam Example",
  title: "Planner in the CRM",
  city: "Ghent, Belgium",
  emails: ["sam@example.com"],
  linkedin: "",
  linkedinFrom: "crm"
};
const asked: string[] = [];
Object.assign(
  O01COPY,
  O01COPYMAKE({
    mode: "real",
    fetch: async url => {
      asked.push(url);
      if (url.includes("/person/history")) return Response.json({ available: true, history: [] });
      if (url.includes("/person?"))
        return Response.json({ available: true, person: RECORD, history: [], historyIn: "crm" });
      return Response.json({ available: true });
    }
  })
);
const { LINKS, linkNow, readLinks, recordKey } = await import("./crm-links.ts");
const { inCrm, recordOf } = await import("./people/members.ts");
const profile = await import("./profile/actions.ts");
const { addressOf, readRecord } = await import("./person/record.ts");
const { whoOf } = await import("./person/full.ts");
const { Record } = await import("./person/tabs.tsx");
const web = { id: "web-1", name: "Sam Example", headline: "Found on the web", positions: [], skills: ["Rail"] },
  own = { id: "a", bo: { id: "candidate:7" }, positions: [] },
  file = { id: "candidate:file-0a1b2c3d-2", bo: { id: "candidate:file-0a1b2c3d-2" }, positions: [] },
  K = part({ P: [web, own, file], redraw() {}, city: () => "", idx: () => 0 });
beforeEach(() => {
  LINKS.of = new Map();
});

test("somebody linked to a record is in the CRM on every page; someone of a file is not", () => {
  assert.deepEqual(
    [web, own, file].map(p => recordKey(part(p))),
    ["", "candidate:7", ""]
  );
  assert.equal(inCrm(K, part(web)), false);
  LINKS.of = new Map([
    ["web-1", { id: "candidate:s2-701" }],
    ["candidate:file-0a1b2c3d-2", { id: "candidate:file-0a1b2c3d-2" }]
  ]);
  assert.deepEqual(
    [web, own, file].map(p => recordKey(part(p))),
    ["candidate:s2-701", "candidate:7", ""]
  );
  assert.equal(inCrm(K, part(web)), true);
  assert.equal(recordOf(K, part(web)), "701", "the number of the CRM");
  assert.equal(profile.inCrm(K, part(web)), true);
});

test("their record is read from the copy, and who they are in the app stays as it was found", async () => {
  const page = document.body.appendChild(document.createElement("div")),
    root = createRoot(page),
    view: FunctionComponent = () => createElement(Record, { K, p: part(web) }),
    draw = () =>
      act(async () => {
        root.render(createElement(view));
        await new Promise(r => setTimeout(r, 20));
      });
  await draw();
  assert.match(page.textContent ?? "", /Not in the CRM/);
  LINKS.of = new Map([["web-1", { id: "candidate:701" }]]);
  await act(async () => readRecord(K, part(web)));
  await draw();
  const said = page.textContent ?? "";
  assert.doesNotMatch(said, /Not in the CRM/);
  for (const words of ["701", "Planner in the CRM", "Ghent, Belgium", "sam@example.com"])
    assert.ok(said.includes(words), words);
  assert.deepEqual([added, web.headline, web.skills], [[], "Found on the web", ["Rail"]]);
  await act(async () => root.unmount());
});

test("a record the CRM made a moment ago is read: a save puts it in the copy. A number that is no key of the copy is not asked for", async () => {
  const read = async (id: string, since: string) => {
    asked.length = 0;
    await readRecord(K, part({ id: `p-${id}`, bo: { id, since } }));
    return asked.length > 0;
  };
  assert.equal(await read("candidate:801", new Date().toISOString()), true);
  assert.equal(await read("candidate-P01", new Date(Date.now() - 7200000).toISOString()), false);
});

test("the address of a profile: whoever is only linked keeps the one the app found, and has the CRM's when it found none", async () => {
  const typed = { id: "typed-1", name: "Typed", positions: [], linkedin: "" },
    found = { id: "web-3", name: "Found", positions: [], linkedin: "https://www.linkedin.com/in/inv-found" };
  RECORD.linkedin = "https://www.linkedin.com/in/inv-of-the-crm";
  LINKS.of = new Map([typed, found].map(p => [p.id, { id: `candidate:9${p.id.length}` }]));
  for (const p of [typed, found]) await readRecord(K, part(p));
  assert.deepEqual(addressOf(part(typed)), { address: RECORD.linkedin, from: "crm" });
  assert.deepEqual(addressOf(part(found)), { address: found.linkedin, from: undefined });
  assert.equal(whoOf(K, part(typed)).li, RECORD.linkedin, "so the full profile can be asked for");
});

test("an answer that was on its way when somebody was saved does not take them out again", async () => {
  let answers: ((r: Response) => void)[] = [];
  const { fetch } = globalThis,
    links = (id?: string) => Response.json({ results: [{ ref: "web-1", links: id ? [{ id }] : [] }] });
  Object.assign(globalThis, { fetch: () => new Promise<Response>(r => answers.push(r)) });
  LINKS.key = "";
  const read = readLinks(K);
  linkNow(part(web), "candidate:701");
  LINKS.key = "";
  answers.shift()?.(links());
  await new Promise(r => setTimeout(r, 10));
  assert.equal(recordKey(part(web)), "candidate:701");
  assert.equal(answers.length, 1, "asked again: the first answer was about before");
  answers.shift()?.(links("candidate:701"));
  assert.equal(await read, true);
  assert.equal(recordKey(part(web)), "candidate:701");
  answers = [];
  Object.assign(globalThis, { fetch });
});

test("people the CRM did not bring are compared, those of a file too, by the addresses of their contact: an e-mail noted on the person itself makes nobody one of the CRM", async () => {
  const bodies: { people: { ref: string; mails: string[] }[] }[] = [],
    { fetch } = globalThis,
    people = [
      { id: "candidate:7", bo: { id: "candidate:7" } },
      file,
      { id: "noted", email: "own@example.com" },
      {
        id: "found",
        email: "own@example.com",
        contact: { workEmail: "work@example.com", personalEmails: ["home@example.com"] }
      }
    ];
  Object.assign(globalThis, {
    fetch: async (_: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)));
      return Response.json({ results: [] });
    }
  });
  LINKS.key = "";
  assert.equal(await readLinks(part({ P: people })), true);
  Object.assign(globalThis, { fetch });
  assert.deepEqual(
    bodies[0].people.map(p => [p.ref, p.mails]),
    [
      [file.id, []],
      ["noted", []],
      ["found", ["work@example.com", "home@example.com"]]
    ]
  );
});
