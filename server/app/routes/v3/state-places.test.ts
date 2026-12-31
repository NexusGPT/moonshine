/* A step that left, or is held or moved in the queue, keeps its place: the job keeps what left by the step's number, so a step
   added, dragged or removed before it would send the same message again. The save is refused and the stored document stays.
   Invented data only. Run: node --test server/app/routes/v3/state-places.test.ts */
import { test } from "node:test";
import assert from "node:assert/strict";
import { memoryDb } from "../../schedule/tests/_memory-db.ts";
import { MIN_GEN, routes } from "./state.ts";

const A = { ch: "out", d: 0, b: "Hello {first}, a role.", subj: "A role" },
  B = { ch: "out", d: 4, b: "{first}, a follow-up." },
  C = { ch: "out", d: 7, b: "{first}, a last word." },
  X = { ch: "out", d: 3, b: "A new step." };
const world = (run: object) =>
  memoryDb({
    "x.sequences": {
      v: 1,
      d: {
        list: [{ id: "s1", name: "Planners", need: null, owner: "user-1", state: "active", steps: [A, B, C] }],
        enrolled: { s1: ["p1"] },
        runs: { s1: { p1: run } },
        tests: []
      }
    }
  });
const left = {
  steps: { 0: { on: "2026-12-01T09:00:00Z", dry: false }, 1: { on: "2026-12-05T09:00:00Z", dry: false } }
};

async function save(db: ReturnType<typeof world>, steps: { ch: string; d: number; b: string }[]) {
  const route = routes.find(r => r.method === "PUT");
  assert.ok(route);
  const doc = structuredClone(db.doc("x.sequences"));
  doc.d.list[0].steps = steps;
  const fail = (code: string, message: string) => {
    throw Object.assign(new Error(message), { code });
  };
  try {
    await route.handler(
      Object.assign(Object.create(null), {
        requestId: "test",
        twin: false,
        db,
        query: new URLSearchParams(),
        params: { key: "x.sequences" },
        req: {
          method: "PUT",
          headers: { "x-vibe-auth-via": "session", "x-vibe-user-id": "user-1", "x-vibe-user-email": "a@example.test" }
        },
        readJson: async () => ({ value: doc, gen: MIN_GEN }),
        json: fail,
        fail
      })
    );
    return "saved";
  } catch (e) {
    return e instanceof Error && "code" in e ? String(e.code) : String(e);
  }
}

test("a step added, dragged or removed before one that left is refused; the document stays", async () => {
  for (const [what, steps] of [
    ["added before", [X, A, B, C]],
    ["added between", [A, X, B, C]],
    ["dragged", [B, A, C]],
    ["a later step dragged before", [C, A, B]],
    ["removed", [B, C]]
  ] as const) {
    const db = world(left);
    assert.equal(await save(db, [...steps]), "refused", what);
    assert.deepEqual(db.doc("x.sequences").d.list[0].steps, [A, B, C], what);
  }
});

test("a step held or moved in the queue keeps its place too", async () => {
  for (const run of [
    { steps: {}, held: "no value for {sector}" },
    { steps: {}, at: { step: 0, day: "2027-01-05" } }
  ])
    assert.equal(await save(world(run), [X, A, B, C]), "refused", JSON.stringify(run));
});

test("what is after the last such step stays free, and the words of a sent step can change", async () => {
  for (const steps of [
    [A, B, X, C],
    [A, B],
    [A, B, C, X],
    [{ ...A, b: "Other words." }, B, C]
  ])
    assert.equal(await save(world(left), steps), "saved");
  assert.equal(await save(world({ steps: {} }), [X, A, B, C]), "saved", "nothing left yet: all is free");
});
