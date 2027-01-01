/* The Inbox in real mode names a conversation's person only by the id the conversation stored (`who`); a stored place alone
   (`person` with no `who`) names nobody. Invented people only.
   Run: node --test public/app/ui/inbox-who.test.ts */

import assert from "node:assert/strict";
import path from "node:path";
import { mock, test } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { scriptOf } from "../../../scripts/lib/module-as-script.ts";
import { fold } from "./fold.ts";
import { askNeed, askReply } from "./inbox/ask.ts";
import { channels } from "./inbox/channels.ts";
import { saysOf, valuesOf } from "./inbox/values.ts";
import { offers, tagsKeep, wordsKeep } from "./inbox/filters.ts";
import { practiceDraft } from "./inbox/practice.ts";
import { serverThreads } from "./inbox/received.ts";
import { byMail, dayOf, LANGS, meansOf, sayings } from "./inbox/said.ts";
import { sampleThreads } from "./inbox/sample.ts";
import { postHand, postReply, readMessages } from "./inbox/server.ts";
import { entryOf, isOpenNeed, joinPeople, madeAt, newest, placesOf, storedThreads, whoOf } from "./inbox/stored.ts";
import { tab } from "./inbox/tab.ts";
import { asleep, dayLabel, msOf, timeOf, tomorrowAt9 } from "./inbox/times.ts";
import { colleagues, firstName, nameIn } from "./inbox-team.ts";
import { messagesIn, needAt, type Wrote } from "./last-contact.ts";

const part = v => v;
const HERE = path.dirname(fileURLToPath(import.meta.url));
/* the page file is a plain browser script: it runs in a context whose window holds the few parts it reads at a load */
type Line = { id: string; msgs: { by?: string; t?: string }[]; [field: string]: unknown };
type Desk = {
  Q: { text: { [id: string]: string }; q: string; turn: string };
  open(k: object, state: string): Line | undefined;
  go(k: object, id: string): void;
  done(k: object): void;
  reopen(k: object, t: Line): void;
  turnOf(t: Line): string;
  handOver(k: object, t: Line, to: string): Promise<void>;
  held(k: object, t: Line): string;
  folk(k: object): object[];
  locked(t: Line): boolean;
  thread(id: string): Line;
  groups(k: object): { day: string; ts: Line[] }[];
  write(id: string, v: string): void;
  send(k: object, t: Line): boolean;
  suggest(k: object, t: Line, tone: string): Promise<void>;
  textOf(t: Line): string;
  stamp(t: Line): string;
  reading(): string;
  readOn(): Promise<void>;
  archive(k: object, t: Line): void;
  count(): Line[];
  waitingIds(k: object): string[];
  readAgain(k: object): void;
};
type Inbox = {
  threads(k: object): { name: string; [field: string]: unknown }[];
  waiting(k: object): number;
  waitingIds(k: object): string[];
};
/** @param saved the stored x.inbox */
function page(
  saved: object,
  fetch: ((url: string, init?: { body: string }) => Promise<object>) | undefined = undefined,
  needs: { need: string; client: string; i: number }[] = [],
  memberId: string | undefined = undefined,
  wrote: Wrote[] = [],
  /** real sending is on and the connection answers conversations itself */
  live = false,
  /** what the AI step "write a message" answers, instead of the real call */
  writes: (() => Promise<{ text: string; sample: boolean }>) | undefined = undefined
) {
  const win: { [name: string]: unknown; O01INBOX?: Inbox; INBOX?: Desk } = {
    addEventListener() {},
    O01: () => ({ real: true, needs }),
    messagesIn,
    needAt,
    O01SEQ: { wrote: () => wrote },
    channels,
    colleagues,
    firstName,
    fold,
    nameIn,
    offers,
    saysOf,
    valuesOf,
    tagsKeep,
    wordsKeep,
    askNeed,
    askReply: writes ?? askReply,
    asleep,
    dayLabel,
    msOf,
    tomorrowAt9,
    dayOf,
    isOpenNeed,
    joinPeople,
    madeAt,
    entryOf,
    meansOf,
    newest,
    placesOf,
    postHand,
    postReply,
    readMessages,
    serverThreads,
    refusedNow: (p?: { id: string }) => p?.id === "asked-to-stop",
    get APP() {
      return K;
    },
    sampleThreads,
    sayings,
    storedThreads,
    tab,
    whoOf,
    O01CLOCK: { todayIn: () => "10:00" },
    APPSERVICE: {
      networkHead: "The network",
      emailHead: "E-mail",
      searchHead: "The people search",
      networkName: "network account",
      emailName: "e-mail account",
      replies: live,
      live
    },
    notReady: () => false,
    LANGS,
    practiceDraft,
    timeOf,
    stopOf: () => "",
    byMail,
    AppStore: {
      get: (k: string, make: () => unknown) => (k === "x.inbox" ? saved : make()),
      save() {},
      me: () => ({ memberId })
    }
  };
  if (fetch) mock.method(globalThis, "fetch", fetch);
  vm.runInContext(
    scriptOf(path.join(HERE, "screen-inbox.ts")),
    vm.createContext({
      window: win,
      document: { addEventListener() {} },
      sessionStorage: { getItem: () => "", setItem() {} },
      URL,
      location: { href: "http://moonshine.test/app" },
      history: { replaceState() {} },
      console,
      fetch
    })
  );
  assert.ok(win.O01INBOX && win.INBOX);
  return { list: win.O01INBOX, desk: win.INBOX };
}
const inbox = (...of: Parameters<typeof page>) => page(...of).list;
const K = {
  S: { arg: new URLSearchParams() },
  P: [
    { id: "sample-1", name: "Wendel Tarrow" },
    { id: "sample-2", name: "Orla Vennick" }
  ],
  T: { members: [{ n: "Ilse Marvent" }] },
  idx: () => 0,
  redraw() {}
};
const entry = (o: object) => ({
  unread: false,
  own: 0,
  status: "waiting",
  need: null,
  msgs: [{ by: "them", at: "2026-01-02T10:00:00Z", t: "Hello (invented)" }],
  ...o
});

test("a conversation with a stored person id is named after that person, wherever the person stands", () => {
  const T = inbox({ c: { a: entry({ who: "id:sample-2", person: 0 }) } }).threads(K);
  assert.deepEqual(JSON.parse(JSON.stringify(T.map(t => [t.id, t.name]))), [["a", "Orla Vennick"]]);
});

test("a conversation with somebody who asked not to be written to waits on nobody", () => {
  const I = inbox({ c: { a: entry({ who: "id:asked-to-stop" }) } }),
    was = K.P.splice(0, K.P.length, { id: "asked-to-stop", name: "Cato Verlinde" });
  try {
    assert.equal(I.threads(K).length, 1);
    assert.deepEqual([I.waiting(K), I.waitingIds(K).length], [0, 0]);
  } finally {
    K.P.splice(0, K.P.length, ...was);
  }
});

test("a conversation with only a stored place names nobody", () => {
  const T = inbox({ c: { a: entry({ person: 0 }), b: entry({ who: "id:sample-9", person: 1 }) } }).threads(K);
  assert.equal(T.length, 0);
});

test("in real mode a conversation of the app's database (a reply the messaging connection brought in) shows under its person, with its last message", async () => {
  const items = [
    {
      kind: "thread",
      threadId: "thr-1",
      person: { id: "sample-2" },
      product: "LinkedIn",
      waiting: true,
      sample: false,
      ownedByMe: true,
      lastMessage: {
        text: "Yes, I am interested (invented)",
        at: "2026-01-02T10:00:00Z",
        direction: "in",
        sendMode: null
      }
    },
    {
      kind: "thread",
      threadId: "thr-2",
      person: { id: "not-on-the-page" },
      product: "LinkedIn",
      waiting: true,
      sample: false,
      lastMessage: null
    },
    {
      kind: "thread",
      threadId: "thr-3",
      person: { id: "sample-1" },
      product: "LinkedIn",
      waiting: true,
      sample: true,
      lastMessage: null
    }
  ];
  const asked: string[] = [],
    I = inbox({ c: {} }, async url => {
      asked.push(url);
      return { ok: true, json: async () => ({ data: { items } }) };
    });
  assert.equal(I.threads(K).length, 0, "nothing until the read answers");
  await new Promise(r => setTimeout(r, 0));
  const T = JSON.parse(JSON.stringify(I.threads(K)));
  assert.deepEqual(asked, ["/api/screens/inbox"], "asked once a page");
  assert.deepEqual(
    T.map(t => [t.id, t.name]),
    [["thr-1", "Orla Vennick"]],
    "only a person on the page, never a sample"
  );
  assert.equal(I.waiting(K), 1, "the person waits on an answer");
  mock.restoreAll();
  assert.equal(T[0].mine, true, "the member's own conversation is theirs, as the server says");
  assert.equal(T[0].need, null, "no sequence wrote to them");
});

test("a conversation a sequence started is about that sequence's need, message by message", async () => {
  const day = (n: number) => `2026-01-0${n}T10:00:00Z`,
    said = (n: number, direction: string) => ({ text: `Invented ${n}`, at: day(n), direction, sendMode: null }),
    lastMessage = said(6, "in"),
    items = [
      {
        ...{ kind: "thread", sample: false, threadId: "thr-1", person: { id: "sample-2" }, product: "LinkedIn" },
        ...{ waiting: true, ownedByMe: true },
        ...{ lastMessage, messages: [said(1, "in"), said(3, "in"), lastMessage] }
      }
    ],
    needs = [0, 1].map(i => ({ need: `Need ${i}`, client: "Brivane Group", i })),
    wrote = [0, 1].map(need => ({ need, at: Date.parse(day(2 + 3 * need)), answered: false })),
    I = inbox({ c: {} }, async () => Response.json({ data: { items } }), needs, undefined, wrote);
  I.threads(K);
  await new Promise(r => setTimeout(r, 0));
  const [T] = JSON.parse(JSON.stringify(I.threads(K)));
  mock.restoreAll();
  assert.equal(T.need, 1, "the need written for last");
  assert.deepEqual(
    T.messages.map(m => m.need),
    [null, 0, 1],
    "an answer to the first need stays with it"
  );
});

/* a thread a person started on the page (`made`) stores the id of the person it is with, the mode and the need's place */
const started = (made: object, conversation = {}) => ({
  c: { "nt-1": entry({ msgs: [], ...conversation }) },
  made: [{ id: "nt-1", p: 0, ch: "ol", need: 0, ...made }]
});
const names = (T: { name: string }[]) => Array.from(T, t => t.name);

test("a started thread shows under the person whose id it stored, in any order of the people", () => {
  const saved = () => started({ who: "id:sample-2", mode: "real" });
  assert.deepEqual(names(inbox(saved()).threads(K)), ["Orla Vennick"]);
  assert.deepEqual(names(inbox(saved()).threads({ ...K, P: [...K.P].reverse() })), ["Orla Vennick"]);
  assert.equal(inbox(saved()).waiting(K), 1);
});

test("a started thread whose person is gone, that stored a place only, or that the sample page started shows nowhere and waits for nobody", () => {
  for (const [why, made] of Object.entries({
    gone: { who: "id:sample-9", mode: "real" },
    "a place only": {},
    "of the sample": { who: "id:sample-2", mode: "sample" }
  })) {
    const saved = started(made),
      before = JSON.stringify(saved),
      I = inbox(saved);
    assert.equal(I.threads(K).length, 0, why);
    assert.equal(I.waiting(K), 0, why);
    assert.equal(JSON.stringify(saved), before, `${why}: the stored document stays as it is`);
  }
});

test("a started thread whose need is gone shows with no need, never under another one", () => {
  const needs = [{ need: "Data engineer", client: "Brivane Group", i: 0 }];
  const at = (place: number) =>
    inbox(started({ who: "id:sample-2", mode: "real", need: place }, { need: place }), undefined, needs).threads(K)[0]
      .need;
  assert.equal(at(0), 0);
  assert.equal(at(9), null);
});

/* two members of one team read the same stored document (invented) */
const TEAM = [
  { memberId: "m-ilse", name: "Ilse Marvent", access: "active" },
  { memberId: "m-jodie", name: "Jodie Varn", access: "active" }
];
const readBy = async (saved: object, memberId: string) => {
  mock.method(globalThis, "fetch", async () => Response.json({ data: { members: TEAM } }));
  const I = inbox(saved, undefined, [], memberId),
    me = { ...K, T: { members: [{ n: TEAM.find(m => m.memberId === memberId)?.name }] } };
  I.threads(me);
  await new Promise(r => setTimeout(r, 20));
  mock.restoreAll();
  return JSON.parse(JSON.stringify({ ...I.threads(me)[0], badge: I.waiting(me), waits: I.waitingIds(me) }));
};
const writers = (t: { messages: { by: string }[] }) => t.messages.map(m => m.by);

test("a conversation one member holds is theirs alone, and each member sees who wrote each message", async () => {
  const saved = {
    c: {
      a: entry({
        who: "id:sample-2",
        own: "m-jodie",
        msgs: [
          { by: "m-ilse", at: "2026-01-02T09:00:00Z", t: "Open to a call? (invented)" },
          { by: "them", at: "2026-01-02T10:00:00Z", t: "Yes (invented)" }
        ],
        replies: [{ t: "Thursday? (invented)", ch: "li", day: "Today", note: "", by: "m-jodie" }]
      })
    }
  };
  const jodie = await readBy(saved, "m-jodie"),
    ilse = await readBy(saved, "m-ilse");
  assert.deepEqual([jodie.mine, ilse.mine], [true, false]);
  assert.deepEqual([jodie.badge, ilse.badge], [1, 0], "the side bar counts only what waits on you");
  assert.deepEqual([jodie.waits, ilse.waits], [["a"], ["a"]], "the need still shows that the person waits");
  assert.deepEqual(writers(jodie), ["Ilse", "", "You"]);
  assert.deepEqual(writers(ilse), ["You", "", "Jodie"]);
});

test("a conversation handed to a colleague is theirs on the server, and only its own account answers in it", async () => {
  const posted: string[] = [],
    said: string[] = [];
  let refuse = false;
  const load = async (memberId: string, item: object) => {
    const thread = {
        kind: "thread",
        threadId: "t-1",
        person: { id: "sample-2" },
        connectionId: "acc-ilse",
        waiting: true
      },
      items = [{ ...thread, ...item }],
      accounts = [{ connectionId: `acc-${memberId.slice(2)}` }];
    const { desk } = page(
      { c: {} },
      async (url: string, init?: { body: string }) => {
        if (init) posted.push(`${url} ${init.body}`);
        if (init && refuse) return Response.json({ error: { message: "They left." } }, { status: 404 });
        return Response.json({ data: { members: TEAM, items, accounts } });
      },
      [],
      memberId
    );
    const k = { ...used, toast: (t: string) => said.push(t) };
    desk.open(k, "");
    desk.folk(k);
    await new Promise(r => setTimeout(r, 20));
    desk.open(k, "");
    return { k, desk, t: () => desk.thread("t-1") };
  };
  const { k, desk, t } = await load("m-ilse", { ownedByMe: true });
  refuse = true;
  await desk.handOver(k, t(), "m-jodie");
  assert.deepEqual([desk.held(k, t()), said.splice(0)], ["Held by you", ["They left."]]);
  refuse = false;
  await desk.handOver(k, t(), "m-jodie");
  assert.equal(posted.at(-1), '/api/actions/hand-thread {"threadId":"t-1","to":"m-jodie"}');
  assert.equal(desk.held(k, t()), "Held by Jodie Varn");
  assert.match(said[0], /handed over to Jodie Varn\. Answers still go from your account\./);
  assert.equal(desk.locked(t()), false, "the account it is on still answers");
  const jodie = await load("m-jodie", { ownedByMe: true });
  assert.deepEqual([jodie.desk.held(jodie.k, jodie.t()), jodie.desk.locked(jodie.t())], ["Held by you", true]);
  const again = await load("m-ilse", {
    ownedByMe: false,
    owner: { memberId: "m-jodie", name: "Jodie Varn", at: null }
  });
  assert.equal(again.desk.held(again.k, again.t()), "Held by Jodie Varn", "after a reload too");
  const left = await load("m-ilse", {
    ownedByMe: false,
    connectionId: "acc-orrin",
    owner: { memberId: "m-orrin", name: "Orrin Dask", at: null },
    ownerLeft: true,
    accountLeft: true
  });
  assert.equal(left.desk.held(left.k, left.t()), "Held by Orrin Dask, who left");
  assert.deepEqual([left.desk.turnOf(left.t()), left.desk.locked(left.t()), left.t().shut], ["me", true, true]);
  await left.desk.handOver(left.k, left.t(), "m-jodie");
  assert.equal(left.desk.held(left.k, left.t()), "Held by Jodie Varn", "somebody holds it again");
  const at = "2026-01-02T09:00:00Z",
    lastMessage = { text: "Thursday? (invented)", at, direction: "out", author: { memberId: "m-ilse" } },
    wrote = async (memberId: string, item: object) =>
      (await load(memberId, { ...item, waiting: false, lastMessage })).t().msgs.flatMap(m => m.by ?? []);
  assert.deepEqual(
    await wrote("m-jodie", { ownedByMe: true }),
    ["m-ilse"],
    "the one who sent it, not who holds it now"
  );
  assert.deepEqual(await wrote("m-ilse", { owner: { memberId: "m-jodie" } }), ["m-ilse"]);
  mock.restoreAll();
});

test("the conversations read after the page opened draw it again on every screen: the menu holds their number", async () => {
  let drawn = 0;
  const was = K.redraw;
  K.redraw = () => void drawn++;
  const I = inbox({ c: {} }, async () => Response.json({ data: { items: [] } }));
  I.threads(K);
  await new Promise(r => setTimeout(r, 0));
  K.redraw = was;
  mock.restoreAll();
  assert.equal(drawn, 1);
});

test("what an older page stored by place names nobody, is nobody's own, and stays stored as it was", async () => {
  const saved = {
      c: {
        a: entry({ who: "id:sample-2", own: 0, replies: [{ t: "Hi (invented)", ch: "li", day: "Today", note: "" }] })
      }
    },
    before = JSON.stringify(saved),
    t = await readBy(saved, "m-ilse");
  assert.equal(t.mine, false);
  assert.equal(t.myTurn, t.wait, "one nobody holds waits on whoever looks, on the client page as in the Inbox");
  assert.deepEqual(writers(t), ["", "Someone on your team"]);
  assert.equal(JSON.stringify(saved), before);
});

const used = { ...K, redraw() {}, toast() {} };
/** a tab that keeps what it is given, as a browser does through a reload */
const keepTab = () => {
  const kept = new Map<string, string>();
  mock.method(tab, "get", (k: string) => kept.get(k) || "");
  mock.method(tab, "put", (k: string, v: string) => void kept.set(k, v));
};

test("a conversation marked done and reopened waits on the reader again at once", () => {
  const { desk } = page({ c: { a: entry({ who: "id:sample-2" }) } });
  desk.open(used, "");
  desk.go(used, "a");
  desk.done(used);
  assert.equal(desk.turnOf(desk.thread("a")), "cand");
  desk.reopen(used, desk.thread("a"));
  assert.equal(desk.turnOf(desk.thread("a")), "me");
});

test("a conversation marked done waits again when the person writes after it", () => {
  const doc: { c: { [id: string]: ReturnType<typeof entry> } } = { c: { a: entry({ who: "id:sample-2" }) } },
    { desk } = page(doc);
  desk.open(used, "");
  desk.go(used, "a");
  desk.done(used);
  assert.equal(desk.turnOf(desk.thread("a")), "cand");
  /* the page read again, first with nothing new, then with a later message */
  const again = () => {
    const other = page(doc).desk;
    other.open(used, "");
    return other.turnOf(other.thread("a"));
  };
  assert.equal(again(), "cand", "nothing new was written");
  doc.c.a.msgs.push({ by: "them", at: "2026-01-05T09:00:00Z", t: "One more question (invented)" });
  assert.equal(again(), "me");
});

test("an archived conversation comes back when the person writes after it, and only then", () => {
  const doc: { c: { [id: string]: ReturnType<typeof entry> } } = { c: { a: entry({ who: "id:sample-2" }) } },
    listed = () => {
      const { desk } = page(doc);
      desk.open(used, "");
      return [desk.count().length, desk.waitingIds(used)];
    },
    { desk } = page(doc);
  desk.open(used, "");
  desk.archive(used, desk.thread("a"));
  assert.deepEqual(listed(), [0, []], "nothing new was written");
  doc.c.a.msgs.push({ by: "them", at: "2026-01-05T09:00:00Z", t: "Still there? (invented)" });
  assert.deepEqual(listed(), [1, ["a"]]);
});

test("a reply that comes while the page is open shows without a reload, after the messages read before", async () => {
  const line = (at: string, text: string) => ({ at: `2026-01-02T${at}:00Z`, text, direction: "in" }),
    first = line("09:00", "Hello (invented)"),
    item = (lastMessage: object) => ({
      ...{
        kind: "thread",
        threadId: "t-1",
        person: { id: "sample-2" },
        connectionId: "acc",
        waiting: true,
        lastMessage
      }
    });
  let items = [item(first)],
    up = true;
  const { desk } = page({ c: {} }, async (url: string) => {
      const openThread = { messages: [line("08:00", "First (invented)"), first] };
      return up
        ? Response.json({ data: { items, accounts: [], ...(url.includes("thread=") ? { openThread } : {}) } })
        : Response.json({}, { status: 500 });
    }),
    texts = () => desk.thread("t-1").msgs.flatMap(m => m.t ?? []),
    settled = () => new Promise(r => setTimeout(r, 20));
  desk.open(used, "");
  await settled();
  desk.open(used, "");
  desk.go(used, "t-1");
  desk.open(used, "");
  await settled();
  desk.open(used, "");
  assert.deepEqual(texts(), ["First (invented)", "Hello (invented)"]);
  up = false;
  await desk.readOn();
  desk.open(used, "");
  assert.equal(texts().length, 2, "a read that fails takes nothing away");
  up = true;
  items = [item(line("10:00", "One more (invented)"))];
  await desk.readOn();
  desk.open(used, "");
  assert.deepEqual(texts(), ["First (invented)", "Hello (invented)", "One more (invented)"]);
  mock.restoreAll();
});

test("each conversation sends on its own while another send is on its way, and never twice", async () => {
  const item = (threadId: string, person: string) => ({
      kind: "thread",
      threadId,
      person: { id: person },
      connectionId: "acc",
      waiting: true,
      lastMessage: { at: "2026-01-02T09:00:00Z", text: "Hello (invented)", direction: "in" }
    }),
    posted: string[] = [];
  const { desk } = page(
    { c: {} },
    async (url: string, init?: { body: string }) => {
      /* the answer of a send never comes: both are on their way at once */
      if (url === "/api/actions/reply-message") {
        posted.push(JSON.parse(init?.body ?? "{}").threadId);
        return new Promise<Response>(() => {});
      }
      return Response.json({
        data: { items: [item("t-1", "sample-1"), item("t-2", "sample-2")], accounts: [{ connectionId: "acc" }] }
      });
    },
    [],
    "m-1",
    [],
    true
  );
  desk.open(used, "");
  await new Promise(r => setTimeout(r, 20));
  desk.open(used, "");
  const send = (id: string) => {
    desk.write(id, `Invented answer to ${id}`);
    return desk.send(used, desk.thread(id));
  };
  assert.equal(send("t-1"), true);
  assert.equal(send("t-2"), true);
  await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(posted, ["t-1", "t-2"], "the second conversation does not wait for the first");
  assert.equal(send("t-1"), false, "the same one is already on its way");
  await new Promise(r => setTimeout(r, 20));
  assert.deepEqual(posted, ["t-1", "t-2"]);
  mock.restoreAll();
});

test("a sample answer is written for nobody: the box holds the person's name alone, and Send asks once", async () => {
  const { desk } = page({ c: { a: entry({ who: "id:sample-2" }) } }, undefined, [], undefined, [], false, async () => ({
      text: "Invented letter about a wind farm role. Send me your CV.",
      sample: true
    })),
    k = { ...used, first: () => "Orla" };
  desk.open(k, "");
  desk.go(k, "a");
  desk.open(k, "");
  await desk.suggest(k, desk.thread("a"), "friendly");
  const text = desk.textOf(desk.thread("a"));
  assert.doesNotMatch(text, /wind|CV/, "nothing of the invented answer");
  assert.match(text, /^Hello Orla,/);
  assert.equal(desk.send(k, desk.thread("a")), false, "the first press only asks");
  assert.equal(desk.thread("a") && desk.textOf(desk.thread("a")), text);
  assert.equal(desk.send(k, desk.thread("a")), true, "the second one sends it as it is");
});

test("a line stands under the day of the time it shows: an old message answered today is of today", () => {
  const now = new Date(),
    msgs = [
      { by: "them", at: new Date(now.getTime() - 9 * 864e5).toISOString(), t: "Hello (invented)" },
      { by: 0, at: now.toISOString(), t: "Answered (invented)" }
    ],
    { desk } = page({ c: { a: entry({ who: "id:sample-2", status: "answered", msgs }) } });
  desk.open(used, "");
  desk.Q.turn = "cand";
  assert.deepEqual(
    [...desk.groups(used)].map(g => g.day),
    ["Today"]
  );
  assert.equal(desk.stamp(desk.thread("a")), now.toTimeString().slice(0, 5));
});

test("the conversations that wait on nobody show the newest first", () => {
  const at = (who: string, day: string) =>
      entry({ who, status: "answered", msgs: [{ by: "them", at: `2026-01-${day}T10:00:00Z`, t: "Hello (invented)" }] }),
    { desk } = page({ c: { old: at("id:sample-1", "02"), recent: at("id:sample-2", "09") } });
  desk.open(used, "");
  /* answered ones stand in the tab Waiting */
  desk.Q.turn = "cand";
  assert.deepEqual(
    [...desk.groups(used)].map(g => g.ts[0].id),
    ["recent", "old"]
  );
});

test("the search box of the Inbox finds a word typed without its accents", () => {
  const says = (who: string, t: string) => entry({ who, msgs: [{ by: "them", at: "2026-01-02T10:00:00Z", t }] }),
    { desk } = page({ c: { a: says("id:sample-1", "Greetings from Beyoğlu"), b: says("id:sample-2", "Hello") } });
  desk.open(used, "");
  desk.Q.q = "beyoglu";
  assert.deepEqual(
    [...desk.groups(used)].map(g => g.ts[0].id),
    ["a"]
  );
});

test("a half-written reply and the open conversation come back after a reload, for the member who wrote it only", () => {
  keepTab();
  const load = (member: string) => page({ c: { a: entry({ who: "id:sample-2" }) } }, undefined, [], member).desk;
  mock.method(globalThis, "fetch", async () => Response.json({ data: { members: [] } }));
  const before = load("m-ilse");
  before.open(used, "loaded");
  before.go(used, "a");
  before.write("a", "Shall we say Thursday");
  before.open(used, "loaded");
  const after = load("m-ilse");
  assert.equal(after.open(used, "loaded")?.id, "a");
  assert.equal(after.Q.text.a, "Shall we say Thursday");
  const other = load("m-jodie");
  other.open(used, "loaded");
  assert.equal(other.Q.text.a, undefined);
  mock.restoreAll();
});

test("conversations that could not be read are said as such, and asked again on a press", async () => {
  let up = false;
  const { desk, list } = page({ c: {} }, async () => ({
    ok: up,
    status: 500,
    json: async () => ({
      data: { items: [{ kind: "thread", threadId: "t", person: { id: "sample-1" }, waiting: true }] }
    })
  }));
  const settled = () => new Promise(r => setTimeout(r, 0));
  desk.open(used, "");
  assert.equal(desk.reading(), "wait");
  await settled();
  assert.equal(desk.reading(), "fail");
  up = true;
  desk.readAgain(used);
  list.threads(used);
  await settled();
  mock.restoreAll();
  assert.equal(desk.reading(), "ok");
  assert.deepEqual(names(list.threads(used)), ["Wendel Tarrow"]);
});

test("a real answer refused is said in the server's words; with no answer from the server, that it may have been sent", async () => {
  const answers = [
    async () => Response.json({ error: { message: "Paused." } }, { status: 409 }),
    async () => Response.json({ error: { message: "internal error" } }, { status: 500 }),
    async () => Promise.reject(new TypeError("fetch failed")),
    async () => Response.json({ ok: true, changes: [{ after: "live" }] })
  ];
  mock.method(globalThis, "fetch", () => answers.shift()?.());
  const said: object[] = [];
  for (let i = 0; i < 4; i++) said.push(await postReply("t", "Hello"));
  mock.restoreAll();
  const mayHaveGone = {
    refused: "This may have been sent: no answer came back. Send the same text again, and it still goes only once."
  };
  assert.deepEqual(said, [{ refused: "Paused." }, mayHaveGone, mayHaveGone, { went: "live" }]);
});

test("a real answer asked again after its answer got lost carries the same key, after a reload too; a refusal, other words or a day later a new one", async t => {
  const kept = new Map<string, string>(),
    was = globalThis.sessionStorage;
  const tabStore = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) };
  Object.defineProperty(globalThis, "sessionStorage", { value: tabStore, configurable: true });
  mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-01-02T09:00:00Z") });
  const keys: string[] = [];
  let status = 0;
  mock.method(globalThis, "fetch", async (_: string, o: { body: string }) => {
    keys.push(JSON.parse(o.body).key);
    if (!status) throw new TypeError("fetch failed");
    return status === 200
      ? Response.json({ ok: true, changes: [{ after: "live" }] })
      : Response.json({ error: { message: "Paused." } }, { status });
  });
  t.after(() => {
    mock.restoreAll();
    mock.timers.reset();
    Object.defineProperty(globalThis, "sessionStorage", { value: was, configurable: true });
  });
  let send = postReply;
  const press = async (answer: number, text = "Hello") => {
    status = answer;
    await send("t", text);
    return keys.at(-1);
  };
  const lost = await press(0);
  assert.equal(await press(503), lost, "no answer came back");
  assert.equal(await press(401), lost, "signed out meanwhile: the first press may still have gone");
  /* the page of a reload reads the tab's own store */
  const reloaded: typeof import("./inbox/server.ts") = await import(`./inbox/server.ts?reloaded=${Date.now()}`);
  send = reloaded.postReply;
  assert.equal(await press(200), lost, "after a reload too");
  const next = await press(409);
  assert.notEqual(next, lost, "a text that went is a new send when it is written again");
  const other = await press(0);
  assert.notEqual(other, next, "a refusal sent nothing");
  assert.notEqual(await press(0, "Hello again"), other);
  const early = await press(0);
  mock.timers.tick(24 * 60 * 60 * 1000 + 1);
  assert.notEqual(await press(200), early, "the server holds a key for a day");
});

test("what a reply means, as the messaging service read it, shows until it is answered; a word it adds later shows nothing", () => {
  const read = (more: object) =>
    storedThreads(
      part({ P: K.P }),
      part({ needs: [] }),
      { c: {} },
      [
        {
          kind: "thread",
          threadId: "t",
          person: { id: "sample-1" },
          waiting: true,
          meaning: "later",
          lastMessage: { at: "2026-01-02T10:00:00Z", direction: "in", text: "Not now (invented)" },
          ...more
        }
      ],
      0,
      {}
    )[0];
  assert.equal(meansOf(read({})), "Open later");
  assert.equal(meansOf(read({ sent: [{ at: "2026-01-02T11:00:00Z", text: "Thank you (invented)" }] })), "");
  assert.equal(meansOf(read({ meaning: null })), "");
  assert.equal(meansOf(read({ meaning: "a-new-word" })), "");
});
