/* The routes of the queue of messages and of the counts per step (sequence-queue.ts), on the job's in-memory documents
   and a stand-in messaging connector. Invented people. Run: node --test server/app/routes/v3/sequence-queue.test.ts */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { IncomingMessage } from "node:http";
import { Socket } from "node:net";
import { routes, wireQueueMessaging, type QueueCtx } from "./sequence-queue.ts";
import type { SequenceMessaging } from "../../schedule/sequences.ts";
import { memoryDb } from "../../schedule/tests/_memory-db.ts";

const sends: unknown[] = [];
const practice: SequenceMessaging = {
  live: async () => ({ live: false }),
  channels: async () => [{ id: "email", label: "email" }],
  send: async input => {
    sends.push(input);
    return { id: "m-1", state: "dry-run" };
  }
};
wireQueueMessaging(async () => ({ connector: practice, refused: false }));
after(() => wireQueueMessaging(null));

const world = () =>
  memoryDb({
    "@members": { "user-1": { id: "member-1", name: "Ines Vandaal", accounts: [] } },
    "x.sequences": {
      v: 1,
      d: {
        list: [
          {
            id: "s1",
            name: "Planners",
            owner: "user-1",
            state: "active",
            rules: [true, false],
            steps: [{ ch: "out", b: "Hello {first}." }]
          }
        ],
        enrolled: { s1: ["p1"] },
        runs: {},
        tests: []
      }
    },
    data: { v: 1, d: { people: [{ id: "p1", firstName: "Ysolde", email: "p1@example.test" }] } }
  });

type Asked = { body?: unknown; query?: string; signedIn?: boolean };
function ctxOf(db: ReturnType<typeof world>, { body, query = "", signedIn = true }: Asked = {}): QueueCtx {
  const req = Object.assign(new IncomingMessage(new Socket()), {
    method: body ? "POST" : "GET",
    headers: signedIn
      ? { "x-vibe-auth-via": "session", "x-vibe-user-id": "user-9", "x-vibe-user-email": "kim@example.com" }
      : {}
  });
  return {
    requestId: "queue-test",
    twin: false,
    db,
    query: new URLSearchParams(query),
    req,
    readJson: async () => body,
    fail: (code, message) => {
      throw Object.assign(new Error(message), { code });
    }
  };
}
const handler = (method: string, path: string) => {
  const found = routes.find(r => r.method === method && r.path === path);
  assert.ok(found, `${method} ${path}`);
  return found.handler;
};
const code = (want: string) => (e: { code?: string }) => e.code === want;
const AT = { seq: "s1", person: "p1", step: 0 };

test("the queue is read by a signed-in person, for 1 to 31 days", async () => {
  const read = handler("GET", "/api/v3/sequences/queue");
  const out = Object(await read(ctxOf(world())));
  assert.equal(out.items[0].text, "Hello Ysolde.");
  assert.equal(out.days, 7);
  await assert.rejects(read(ctxOf(world(), { signedIn: false })), code("unauthenticated"));
  await assert.rejects(read(ctxOf(world(), { query: "days=400" })), code("invalid"));
});

test("move, check and stop write the run and send nothing; a refusal says why; a wrong body is named", async () => {
  const db = world();
  const post = (name: string, body: object) => handler("POST", `/api/v3/sequences/queue/${name}`)(ctxOf(db, { body }));
  const day = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
  assert.deepEqual(await post("move", { ...AT, day }), { ok: true });
  assert.deepEqual(await post("check", { ...AT, checked: true }), { ok: true });
  const run = Object(db.doc("x.sequences").d.runs.s1.p1);
  assert.deepEqual([run.at.day, run.ok.by], [day, "user-9"]);
  await assert.rejects(post("move", { ...AT, day: "2020-01-01" }), code("refused"));
  await assert.rejects(post("move", { ...AT, day: "tomorrow" }), code("invalid"));
  await assert.rejects(post("check", { ...AT, checked: true, by: "someone else" }), code("invalid"));
  assert.deepEqual(await post("stop", { seq: "s1", person: "p1" }), { ok: true });
  await assert.rejects(post("stop", { seq: "s1", person: "p9" }), code("refused"));
  assert.equal(sends.length, 0);
});

test("the counts per step take a period", async () => {
  const figures = handler("GET", "/api/v3/sequences/figures");
  const out = Object(await figures(ctxOf(world(), { query: "from=2026-12-01&to=2026-12-31" })));
  assert.deepEqual([out.from, out.to, out.sequences[0].steps[0].waiting], ["2026-12-01", "2026-12-31", 1]);
  await assert.rejects(figures(ctxOf(world(), { query: "from=December" })), code("invalid"));
});

/* step 1 went as practice, then real sending is switched on; refused: the connector has no key yet, so nothing leaves */
async function afterPractice(refused: boolean) {
  const db = world();
  const doc = db.doc("x.sequences").d;
  doc.list[0].steps = [
    { ch: "out", b: "Hello {first}." },
    { ch: "out", d: 3, b: "{first}, again." }
  ];
  doc.runs.s1 = {
    p1: { steps: { 0: { ch: "out", on: "2026-12-01T10:00:00.000Z", by: "timer", dry: true, channel: "email" } } }
  };
  wireQueueMessaging(async () => ({ connector: { ...practice, live: async () => ({ live: true }) }, refused }));
  const figures = Object(await handler("GET", "/api/v3/sequences/figures")(ctxOf(db))),
    queue = Object(await handler("GET", "/api/v3/sequences/queue")(ctxOf(db)));
  return {
    db,
    waiting: figures.sequences[0].steps.map((x: { waiting: number }) => x.waiting),
    next: queue.items[0].step
  };
}

test("after a practice run, with sending on, the figures wait where the queue and the job send: step 1", async () => {
  const out = await afterPractice(false);
  assert.deepEqual([out.waiting, out.next], [[1, 0], 0]);
});

test("with no messaging key nothing leaves: the figures, the queue and its actions still name one same step", async () => {
  const { db, waiting, next } = await afterPractice(true);
  assert.deepEqual([waiting, next], [[0, 1], 1]);
  const day = new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
  const moved = await handler("POST", "/api/v3/sequences/queue/move")(ctxOf(db, { body: { ...AT, step: 1, day } }));
  assert.deepEqual(moved, { ok: true });
});
