/* A run of the sequences job that is cut short (the server stops, or the database is away for a while): one step at most is left whose
   answer nobody knows, everybody else gets their message at the next run, and a person says what became of the one that may have gone.
   In memory, a stand-in messaging connector, invented people.
   Run: node --test server/app/schedule/tests/cut-short.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { keepSequences } from "../../routes/v3/state.ts";
import { runSequences } from "../sequences.ts";
import type { SequenceMessaging } from "../sequences.ts";
import type { PersonRun } from "../stored-docs.ts";
import { memoryDb } from "./_memory-db.ts";

const NOON = new Date("2026-12-09T11:03:00Z"),
  LATER = new Date("2026-12-09T11:08:00Z");
const MAY_HAVE_GONE = "step 1 may have gone: its answer was not written";
const world = (runs: { [person: string]: PersonRun } = {}) =>
  memoryDb({
    "@members": { "user-1": { id: "member-1", name: "Ines Vandaal", accounts: [] } },
    "x.sequences": {
      v: 1,
      d: {
        list: [
          {
            id: "s1",
            name: "Planners",
            need: null,
            owner: "user-1",
            state: "active",
            sent: 0,
            steps: [{ ch: "out", d: 0, b: "Hello {first}, a planner role.", subj: "A planner role" }]
          }
        ],
        enrolled: { s1: ["p1", "p2", "p3"] },
        runs: { s1: runs },
        tests: []
      }
    },
    data: {
      v: 1,
      d: { people: ["p1", "p2", "p3"].map(id => ({ id, firstName: "Ysolde", email: `${id}@example.test` })) }
    }
  });
type Db = ReturnType<typeof world>;
/** a messaging service that writes down who it was asked to write to */
const service = (answer: (nth: number) => Promise<unknown> | unknown = () => {}, live = false) => {
  const to: string[] = [];
  const messaging: SequenceMessaging = {
    live: async () => ({ live }),
    channels: async () => [{ id: "email", label: "E-mail" }],
    send: async input => {
      to.push(input.to.split("@")[0]);
      await answer(to.length);
      return { id: "m-1", state: "dry-run" };
    }
  };
  return { to, messaging };
};
const stepOf = (db: Db, id: string) => db.doc("x.sequences").d.runs.s1[id]?.steps[0];

test("a server that dies in the middle of a run: the sent one is recorded, one may have gone, the others go at the next run", async () => {
  const db = world();
  let asked = () => {};
  const second = new Promise<void>(ok => {
    asked = ok;
  });
  const dying = service(nth => {
    if (nth < 2) return;
    asked();
    return new Promise(() => {}); /* the answer never comes: the process is gone */
  });
  void runSequences({ db, messaging: dying.messaging, now: NOON });
  await second;
  assert.equal(stepOf(db, "p1")?.dry, true, "the answer is written right after the send, not at the end of the run");

  const next = service();
  await runSequences({ db, messaging: next.messaging, now: LATER });
  assert.deepEqual(next.to, ["p3"], "the third never went, so it goes now; the second may have gone, so it does not");
  assert.equal(db.doc("x.sequences").d.runs.s1.p2.held, MAY_HAVE_GONE);
});

test("a server that is told to stop ends after the send it is at: nobody is left uncertain", async () => {
  const db = world(),
    first = service();
  const out = await runSequences({
    db,
    messaging: first.messaging,
    now: NOON,
    stopping: () => first.to.length === 1
  });
  assert.deepEqual(first.to, ["p1"]);
  assert.match(out.note, /2 back to wait/);
  const next = service();
  await runSequences({ db, messaging: next.messaging, now: LATER });
  assert.deepEqual(next.to, ["p2", "p3"]);
});

test("the database away for a while in the middle of a run: only the one that went is uncertain, the others go once it is back", async () => {
  const db = world(),
    query = db.query;
  let away = 0;
  const mail = service(nth => {
    if (nth === 1) away = 3;
  });
  db.query = (sql, params) => {
    if (away-- > 0) return Promise.reject(Object.assign(new Error("connection terminated"), { code: "ECONNRESET" }));
    return query(sql, params);
  };
  await runSequences({ db, messaging: mail.messaging, now: NOON }).catch(() => {});
  await runSequences({ db, messaging: mail.messaging, now: LATER });
  assert.deepEqual(mail.to, ["p1", "p2", "p3"], "everybody once");
  assert.equal(db.doc("x.sequences").d.runs.s1.p1.held, MAY_HAVE_GONE);
});

test("a step claimed whose answer was never written is never sent again: it may have gone", async () => {
  const db = world({ p1: { steps: { 0: { ch: "out", at: "12:03", on: "2026-12-01T11:03:00.000Z", by: "timer" } } } });
  for (const live of [false, true]) {
    const next = service(undefined, live);
    await runSequences({ db, messaging: next.messaging, now: NOON });
    assert.ok(!next.to.includes("p1"));
    assert.equal(db.doc("x.sequences").d.runs.s1.p1.held, MAY_HAVE_GONE);
  }
});

/* what the page saves when a person says what became of a step */
const ON = "2026-12-08T11:03:00.000Z",
  claim = { ch: "out", at: "12:03", on: ON, by: "timer" };
const say = (db: Db, person: string, how: "went" | "again", on = ON) => {
  const stored = db.doc("x.sequences"),
    page = { d: { ...stored.d, runs: { s1: { [person]: { steps: {}, settled: { 0: { how, on } } } } } } };
  keepSequences(page, stored, "user-1");
  Object.assign(stored.d, page.d);
};

test("a step that may have gone: a person says it went, and it counts as sent; or sends it again, and it goes once more", async () => {
  const db = world({
    p1: { steps: { 0: { ...claim } }, held: MAY_HAVE_GONE },
    p2: { steps: { 0: { ...claim } }, held: MAY_HAVE_GONE },
    p3: { steps: { 0: { ...claim, failed: "the mailbox is full" } } }
  });
  say(db, "p1", "went");
  say(db, "p2", "again");
  say(db, "p3", "again");
  assert.deepEqual(db.doc("x.sequences").d.runs.s1.p1, { steps: { 0: { ...claim, dry: false } } });
  const next = service();
  await runSequences({ db, messaging: next.messaging, now: NOON });
  assert.deepEqual(next.to, ["p2", "p3"]);
});

test("a step on its way now, one sent, or an older record of it is not a person's to say: nothing is taken back, nothing goes twice", () => {
  const runs: { [person: string]: PersonRun } = {
      p1: { steps: { 0: { ...claim } } },
      p2: { steps: { 0: { ...claim, dry: false } } },
      p3: { steps: { 0: { ...claim } }, held: MAY_HAVE_GONE }
    },
    db = world(structuredClone(runs));
  for (const how of ["again", "went"] as const) {
    say(db, "p1", how);
    say(db, "p2", how);
    say(db, "p3", how, "2026-12-01T11:03:00.000Z");
  }
  assert.deepEqual(db.doc("x.sequences").d.runs.s1, runs);
});
