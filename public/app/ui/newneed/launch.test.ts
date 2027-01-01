/* "Launch" on New need says created only when the need is saved, and starts its first search then, once. Invented data only.
   Run: node --test public/app/ui/newneed/launch.test.ts */
import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";
import { openPage } from "../tests/open-page.ts";

const { answers } = await openPage({});
const { APP } = await import("../../_kit/app.ts"),
  { finish } = await import("./launch.ts"),
  { readSearchForm } = await import("./search.ts"),
  { restart, S } = await import("./state.ts"),
  { SIGNED_OUT } = await import("../store-flush.ts"),
  { data } = await import("../people/members.ts");

const RUN = "/api/v3/people-search/run";
answers[RUN] = { runId: "run-invented", status: "done", at: "2026-12-10T09:00:00.000Z", source: "prism", people: [] };
/** what the next saves of the needs answer, one each; then they are taken */
let refusals: number[] = [],
  runs = 0,
  saves = 0;
const served = globalThis.fetch,
  wait = globalThis.setTimeout;
mock.method(globalThis, "fetch", async (url: string, init?: RequestInit) => {
  const { pathname } = new URL(url, location.href);
  if (pathname === RUN && init?.method === "POST") runs++;
  if (pathname === "/api/v3/state/x.needs") {
    saves++;
    const status = refusals.shift();
    if (status) return Response.json({ error: { message: "Only a team lead changes this" } }, { status });
  }
  return served(url, init);
});
/* the 5 s before a failed save is tried again pass at once */
mock.method(globalThis, "setTimeout", (f: () => void, ms?: number) => wait(f, ms === 5000 ? 30 : ms));

const said: string[] = [],
  went: string[] = [],
  lines: (string | undefined)[] = [];
mock.method(APP, "toast", (t: string) => void said.push(t));
mock.method(APP, "go", (v: string) => void went.push(v));
mock.method(APP, "redraw", () => void lines.push(S.saveFail?.reason));

beforeEach(() => {
  for (const list of [said, went, lines]) list.length = 0;
  runs = saves = 0;
  restart();
  Object.assign(S, {
    ...{ title: "Quay planner", client: "Harbour Works", first: "now" },
    srch: readSearchForm({ keywords: [{ concept: "Quay", en: ["quay"] }] })
  });
  document.body.dataset.cur = "o01-newneed";
});
const searchDone = async () => {
  for (let i = 0; i < 100 && (!S.frun || S.frun.busy); i++) await new Promise(r => wait(r, 10));
};

test("a save that fails and lands when tried again: created is said once, and the first search starts once", async () => {
  refusals = [500];
  await finish(APP);
  await searchDone();
  assert.ok(lines.includes("offline"), "the page says it is not saved yet");
  assert.deepEqual(said, ["Quay planner created and saved"]);
  assert.deepEqual(went, ["o01-need"]);
  assert.deepEqual([runs, S.saving, S.saveFail], [1, false, null]);
  assert.ok(saves >= 2);
});

test("nobody is signed in any more: the page says so, and no search starts", async () => {
  refusals = [401];
  await finish(APP);
  assert.deepEqual([S.saveFail?.reason, S.saveFail?.line], ["signed-out", SIGNED_OUT]);
  assert.deepEqual([said, went, runs, S.saving], [[], [], 0, false]);
});

test("a need the server refuses is not said created", async () => {
  refusals = [403];
  await finish(APP);
  assert.deepEqual([S.saveFail?.reason, S.saveFail?.line], ["refused", "Not saved: Only a team lead changes this."]);
  assert.deepEqual([said, went, runs], [[], [], 0]);
});

test("a save that lands after the person went to another page leaves them there", async () => {
  refusals = [500];
  const done = finish(APP);
  document.body.dataset.cur = "o01-people";
  await done;
  await searchDone();
  assert.deepEqual([said, went, runs], [["Quay planner created and saved"], [], 1]);
  assert.equal(data(APP).needs.at(-1)?.need, "Quay planner");
});
