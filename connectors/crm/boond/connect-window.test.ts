/* The Connect window of BoondManager (connect-window.js), drawn by the kit in jsdom: which way first, then the steps and the boxes of that
   way, the line that says that it goes both ways, and what a test that failed marks. Keys, accounts and answers are invented.
   Run: node --test connectors/crm/boond/connect-window.test.ts */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import type { WindowAnswer, WindowCtx } from "../../../server/connectors/contracts/_shapes.ts";
import { el, fetchInto, input } from "../../../server/page-of.ts";
import mount from "./connect-window.js";
import { linkOf } from "./lib/link.ts";

const read = (file: string) => readFileSync(new URL(file, import.meta.url), "utf8");
const KIT = ["connect-kit.js", "connect-kit-answers.js"].map(f => read(`../../../public/app/_kit/${f}`));
const BOTH_WAYS =
  'Moonshine copies from BoondManager every night. It adds a person there only when someone presses "Add to the CRM", and never changes an existing record.';
const DIRECT = ["ct-invented-1", "ck-invented-1", "ut-invented-1"];
const NEXUS = ["invented-nexus-key", "https://nexus.example.test", "tool-invented-7", "cred-invented-9"];
const CONNECTED = { state: "connected", account: "Kadenwyck" };
const wait = () => new Promise(r => setTimeout(r, 20));

type Given = { state?: WindowCtx["state"]; mayType?: boolean; keyed?: boolean; way?: string | null };
/** The window as the Connections page opens it: `way` is what the server says is set up (null: it gives no answer), each test is answered with the next of `answers`. */
async function open(
  answers: Partial<WindowAnswer>[] = [],
  { state, mayType, keyed = false, way = "none" }: Given = {}
) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" });
  const calls: Parameters<typeof fetchInto>[0] = [],
    done: object[] = [];
  const told = way === null ? { error: { code: "unavailable", message: "no answer" } } : { state: way };
  dom.window.fetch = fetchInto(calls, () => (calls.at(-1)?.url.endsWith("/way") ? told : answers.shift()));
  for (const file of KIT) dom.window.eval(file);
  dom.window.ConnectKit.open(
    { default: mount },
    {
      kind: "crm",
      name: "boond",
      state: state ?? { state: "not-connected" },
      brand: { name: "Moonshine" },
      mayType,
      services:
        mayType === false ? undefined : [{ name: "boond", label: "BoondManager", loads: true, current: keyed, keyed }],
      done: (a: object) => done.push({ ...a })
    }
  );
  await wait();
  const doc = dom.window.document;
  const texts = (sel: string) => [...doc.querySelectorAll(sel)].map(n => n.textContent ?? "");
  const boxes = () => [...doc.querySelectorAll<HTMLInputElement>("input.ck-key")];
  const press = async (words: string) => {
    const button = [...doc.querySelectorAll("button")].find(b => b.textContent === words);
    assert.ok(button, `a button "${words}"`);
    button.click();
    await wait();
  };
  return {
    doc,
    calls,
    done,
    texts,
    boxes,
    press,
    names: () => boxes().map(b => (b.getAttribute("aria-label") ?? "").replace(/^Step \d+: /, "")),
    type: (values: string[]) => {
      for (const [i, v] of values.entries()) boxes()[i].value = v;
    },
    says: () => texts(".ck-failed [role=alert]").join(),
    wrong: () => boxes().flatMap((b, i) => (b.getAttribute("aria-invalid") ? [i] : [])),
    /** the tests that were asked for */
    sent: () => calls.filter(c => !c.url.endsWith("/way")).map(c => [c.url.split("/").at(-1), c.body])
  };
}
/** The window with a way picked and its boxes filled, once Connect was pressed. */
async function tried(way: "Directly" | "Through Nexus", answer: Partial<WindowAnswer>) {
  const w = await open([answer]);
  await w.press(way);
  w.type(way === "Directly" ? DIRECT : NEXUS);
  await w.press("Connect");
  return w;
}

test("the window asks first which way, and draws no box before it knows", async () => {
  const w = await open();
  assert.match(el(w.doc, ".ck-pick p").textContent ?? "", /^How do you connect BoondManager\?$/);
  assert.deepEqual(w.texts("[data-ck-pick]"), ["Directly", "Through Nexus"]);
  assert.deepEqual([w.boxes().length, w.texts(".ck-step").length, w.texts(".ck-test").length], [0, 0, 0]);
  assert.deepEqual(w.sent(), []);
});

test("each way has its steps, its boxes, and the line that it goes both ways, above Connect", async () => {
  for (const [way, names, steps] of [
    ["Directly", ["Client token", "Client key", "User token"], 4],
    ["Through Nexus", ["Nexus key", "Nexus address", "Tool id", "Credential id"], 3]
  ] as const) {
    const w = await open();
    await w.press(way);
    assert.deepEqual(w.names(), names);
    assert.equal(w.texts(".ck-step").length, steps, way);
    assert.deepEqual(w.texts(".ck-cost"), [BOTH_WAYS]);
    const line = el(w.doc, ".ck-cost"),
      connect = el(w.doc, ".ck-test");
    assert.ok(line.compareDocumentPosition(connect) & 4, "read before the button is pressed");
    assert.equal(connect.textContent, "Connect");
    assert.equal(w.texts("[data-ck-pick]").length, 0);
    /* on a phone the row of the button stays in sight, and anything under it would not */
    assert.ok(el(w.doc, ".ck-side > .ck-actions:last-child").contains(connect), "nothing stands below its row");
    assert.match(el(w.doc, ".ck-side > .ck-actions:last-child").textContent ?? "", /Connect another way$/);
  }
});

test("what is typed goes as one key, which says the way; spaces around a value are dropped", async () => {
  const w = await tried("Directly", CONNECTED);
  const [[path, body]] = w.sent();
  assert.equal(path, "test");
  assert.deepEqual(linkOf(body.key), {
    kind: "direct",
    clientToken: "ct-invented-1",
    clientKey: "ck-invented-1",
    userToken: "ut-invented-1"
  });
  assert.ok(body.key.endsWith("ck-invented-1"), "the secret is last: its end is what the page shows of a kept key");

  const n = await open([CONNECTED]);
  await n.press("Through Nexus");
  n.type([" invented-nexus-key ", " https://nexus.example.test ", "tool-invented-7\t", " cred-invented-9"]);
  await n.press("Connect");
  assert.deepEqual(linkOf(n.sent()[0][1].key), {
    kind: "nexus",
    address: "https://nexus.example.test",
    toolId: "tool-invented-7",
    credentialId: "cred-invented-9",
    key: "invented-nexus-key"
  });
  assert.ok(n.sent()[0][1].key.endsWith("invented-nexus-key"));
});

test("the address of Nexus may stay empty, where the server names one", async () => {
  const w = await open([CONNECTED]);
  await w.press("Through Nexus");
  w.type(["invented-nexus-key", "", "tool-invented-7", "cred-invented-9"]);
  await w.press("Connect");
  const link = linkOf(w.sent()[0][1].key);
  assert.ok(link.kind === "nexus");
  assert.equal(link.address, null);
});

test("a box left empty is marked, and nothing is sent", async () => {
  const w = await open();
  await w.press("Directly");
  w.type(["ct-invented-1", "", "ut-invented-1"]);
  await w.press("Connect");
  assert.deepEqual([w.wrong(), w.sent()], [[1], []]);
});

test("another way can be picked after all", async () => {
  const w = await open();
  await w.press("Directly");
  await w.press("Connect another way");
  assert.deepEqual([w.boxes().length, w.texts("[data-ck-pick]").length], [0, 2]);
  await w.press("Through Nexus");
  assert.deepEqual(w.names(), ["Nexus key", "Nexus address", "Tool id", "Credential id"]);
});

test("a way nobody tried yet says Connect, also when the server did not say which way is set up, or the other way failed", async () => {
  const says = (w: Awaited<ReturnType<typeof open>>) => [el(w.doc, ".ck-test").textContent, w.says()];
  for (const way of ["Directly", "Through Nexus"]) {
    const silent = await open([], { way: null });
    await silent.press(way);
    assert.deepEqual(says(silent), ["Connect", ""], `${way}, with no answer about the way`);
    assert.ok(silent.boxes().every(b => !b.readOnly && !b.disabled));
  }
  const w = await tried("Directly", { state: "failed", code: "refused", mark: "keys" });
  assert.equal(says(w)[0], "Try again");
  await w.press("Connect another way");
  await w.press("Through Nexus");
  assert.deepEqual(says(w), ["Connect", ""], "the other way failed, not this one");
});

test("a test that failed says what is wrong, on the box it is about", async () => {
  const cases: ["Directly" | "Through Nexus", string, string, number[]][] = [
    [
      "Directly",
      "keys",
      "BoondManager refused these keys. Copy the three again, and check that API calls are allowed.",
      []
    ],
    ["Directly", "quota", "BoondManager's monthly limit of API calls is reached.", []],
    [
      "Directly",
      "open-states",
      "BoondManager marks no opportunity state as active. Name yours in the setting open_states.",
      []
    ],
    [
      "Directly",
      "states-setting",
      "A setting names a state BoondManager does not have. Check open_states and do_not_contact_states.",
      []
    ],
    [
      "Through Nexus",
      "quota-or-keys",
      "BoondManager refused the call: its monthly limit is reached, or its keys in Nexus are wrong.",
      []
    ],
    ["Through Nexus", "nexus-key", "Nexus refused this key.", [0]],
    ["Through Nexus", "address", "Type the https address of the Nexus API: this server names none.", [1]],
    ["Through Nexus", "tool", "Nexus has no tool with this id for this key.", [2]],
    ["Through Nexus", "credential", "BoondManager refused the keys kept in Nexus under this id.", [3]],
    ["Through Nexus", "nexus-ids", "Nexus refused the call. Check the tool id and the credential id.", []]
  ];
  for (const [way, mark, words, wrong] of cases) {
    const w = await tried(way, { state: "failed", code: "refused", mark });
    assert.deepEqual([w.says(), w.wrong()], [words, wrong], mark);
    assert.equal(el(w.doc, ".ck-test").textContent, "Try again");
    assert.equal(w.boxes()[0].value, way === "Directly" ? DIRECT[0] : NEXUS[0], "what was typed stays");
  }
});

test("a right the user lacks is marked in the steps, beside those that were read", async () => {
  const answer = {
    state: "failed",
    code: "refused",
    missing: ["Companies"],
    read: ["Candidates", "Opportunities"]
  } as const;
  const w = await tried("Directly", { ...answer, missing: [...answer.missing], read: [...answer.read] });
  assert.equal(w.says(), "Missing: Companies");
  assert.deepEqual(w.texts(".ck-perm.ck-bad code"), ["Companies"]);
  assert.deepEqual(w.texts(".ck-perm.ck-read code"), ["Candidates", "Opportunities"]);
  assert.deepEqual(w.texts(".ck-perm code"), ["Candidates", "Resources", "Companies", "Opportunities"]);
});

test("no answer and a wait are nobody's fault", async () => {
  assert.equal(
    (await tried("Directly", { state: "failed", code: "unavailable" })).says(),
    "BoondManager did not answer."
  );
  const busy = await tried("Through Nexus", { state: "failed", code: "rate-limited" });
  assert.deepEqual([busy.says(), busy.wrong()], ["BoondManager asks to wait.", []]);
});

test("the account that was reached is shown, with Copy now, and what nobody will show as", async () => {
  const w = await tried("Directly", { ...CONNECTED, hidden: ["Do not contact"] });
  const shown = el(w.doc, ".ck-card").textContent ?? "";
  assert.ok(shown.includes("Kadenwyck"));
  assert.ok(
    shown.includes(
      'No candidate state in BoondManager says "Do not contact", so nobody will show with that mark. The setting do_not_contact_states can name yours.'
    )
  );
  await w.press("Copy now");
  assert.deepEqual(w.done.at(-1), { result: "connected", next: "copy" });
});

test("opened on a kept key that fails, it draws that way with its failure, and tests the kept key when nothing is typed", async () => {
  const state = { state: "failed", code: "unavailable" as const, last4: "ed-1" };
  for (const [way, names] of [
    ["direct", ["Client token", "Client key", "User token"]],
    ["nexus", ["Nexus key", "Nexus address", "Tool id", "Credential id"]]
  ] as const) {
    const w = await open([CONNECTED], { state, keyed: true, way });
    assert.deepEqual(w.names(), names, way);
    assert.equal(w.says(), "BoondManager did not answer.");
    await w.press("Try again");
    assert.deepEqual(w.sent(), [["test", {}]]);
  }
  const broken = await open([], { state, keyed: true, way: "broken" });
  assert.equal(
    broken.texts("[data-ck-pick]").length,
    2,
    "a key that cannot be read says no way: the question is asked"
  );
});

test("the way that is not the kept one asks for its three values: an empty box never tests the other way's key", async () => {
  const w = await open([], { state: { state: "failed", code: "unavailable" }, keyed: true, way: "direct" });
  await w.press("Connect another way");
  await w.press("Through Nexus");
  el(w.doc, ".ck-test").click();
  await wait();
  assert.equal(w.wrong().length, 1);
  assert.deepEqual(w.sent(), []);
});

test("the older installation, with the ids on the server, keeps its one box: a new key changes nothing else", async () => {
  const state = { state: "failed", code: "unavailable" as const };
  const w = await open([CONNECTED], { state, keyed: true, way: "server" });
  assert.deepEqual(w.names(), ["Nexus key"]);
  assert.deepEqual(w.texts(".ck-cost"), [], "it writes only when the server says so");
  w.type([" invented-nexus-key "]);
  el(w.doc, ".ck-test").click();
  await wait();
  assert.deepEqual(w.sent().at(-1), ["test", { key: "invented-nexus-key" }]);
  for (const [mark, words] of [
    ["server-ids", "The server names no tool. Set CRM_TOOL_ID and CRM_CREDENTIAL_ID there."],
    ["server-key", "The Nexus key is not set."]
  ]) {
    const f = await open([], {
      way: "server",
      state: { state: "failed", code: "not-connected", mark },
      keyed: true
    });
    assert.equal(f.says(), words);
  }
});

test("the older installation before it has a key: its one box at once, and an empty one is asked for, never tested", async () => {
  const w = await open([CONNECTED], { way: "server" });
  assert.deepEqual(w.names(), ["Nexus key"]);
  await w.press("Connect");
  assert.deepEqual([w.wrong(), w.sent()], [[0], []]);
  w.type(["invented-nexus-key"]);
  await w.press("Connect");
  assert.deepEqual(
    w.sent(),
    [["test", { key: "invented-nexus-key" }]],
    "the plain key: its codes, views and switch stay"
  );
});

test("a way picked before the server said which one is set up stays", async () => {
  const w = await open([], { way: "none" });
  await w.press("Directly");
  assert.deepEqual(w.names(), ["Client token", "Client key", "User token"]);
});

test("opened on a connection in use, the account shows at once; another key is asked for on the way in use", async () => {
  const w = await open([], { state: CONNECTED, keyed: true, way: "nexus" });
  assert.ok((el(w.doc, ".ck-card").textContent ?? "").includes("Kadenwyck"));
  assert.deepEqual(w.calls, []);
  await w.press("Use another key");
  assert.deepEqual([w.sent(), w.names()], [[], ["Nexus key", "Nexus address", "Tool id", "Credential id"]]);
  assert.equal(w.says(), "", "nothing failed");
  await w.press("Connect another way");
  assert.equal(w.texts("[data-ck-pick]").length, 2);
});

test("a member is asked nothing, sees no step and no box, and can test", async () => {
  const w = await open([CONNECTED], { mayType: false, state: { state: "failed", code: "unavailable" } });
  assert.deepEqual([w.boxes().length, w.texts(".ck-step").length, w.texts("[data-ck-pick]").length], [0, 0, 0]);
  assert.deepEqual(w.calls, []);
  el(w.doc, ".ck-test").click();
  await wait();
  assert.deepEqual(w.sent(), [["test", {}]]);
});

test("the window uses the kit only, names no route, and never shows a key", async () => {
  const src = read("connect-window.js");
  assert.doesNotMatch(src, /\/api\//);
  assert.doesNotMatch(src, /document\.|innerHTML|fetch\(/);
  const w = await tried("Directly", { state: "failed", code: "refused", mark: "keys" });
  for (const value of DIRECT) assert.ok(!w.doc.documentElement.outerHTML.includes(value));
  assert.ok(input(w.doc, "input.ck-key").value);
});
