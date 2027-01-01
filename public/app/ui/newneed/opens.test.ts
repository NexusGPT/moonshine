/* A need made with "Launch" opens on its people while its first search runs, before anybody came. Invented data only.
   Run: node --test public/app/ui/newneed/opens.test.ts */
import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { openPage } from "../tests/open-page.ts";

await openPage({});
const { APP } = await import("../../_kit/app.ts"),
  { finish } = await import("./launch.ts"),
  { O01NEEDPAGE: P } = await import("../screen-need.ts"),
  { readSearchForm } = await import("./search.ts"),
  { S } = await import("./state.ts");

const RUN = "/api/v3/people-search/run",
  served = globalThis.fetch,
  /** the answer of the run, given when the test says so */
  run = { answer: (_: Response) => {}, asked: false },
  answered = new Promise<Response>(done => {
    run.answer = done;
  });
mock.method(globalThis, "fetch", async (url: string, init?: RequestInit) => {
  if (new URL(url, location.href).pathname !== RUN) return served(url, init);
  run.asked = true;
  return answered;
});
mock.method(APP, "go", () => {});
mock.method(APP, "redraw", () => {});

const until = async (is: () => boolean) => {
  for (let i = 0; i < 200 && !is(); i++) await new Promise(r => setTimeout(r, 10));
  assert.ok(is());
};

test("while the first search runs the need opens on People; the same need with no search running opens on its Brief", async () => {
  Object.assign(S, {
    ...{ title: "Quay planner", client: "Harbour Works", first: "now" },
    srch: readSearchForm({ keywords: [{ concept: "Quay", en: ["quay"] }] })
  });
  document.body.dataset.cur = "o01-newneed";
  const open = () => {
    P.Q.tabNeed = "";
    history.replaceState(null, "", "/app/ui/index.html");
    assert.equal(P.enter(APP, "loaded")?.need, "Quay planner");
    return P.Q.tab;
  };
  await finish(APP);
  await until(() => run.asked);
  assert.equal(open(), "people");
  run.answer(
    Response.json({
      runId: "run-invented",
      status: "done",
      at: "2026-12-10T09:00:00.000Z",
      source: "prism",
      people: []
    })
  );
  await until(() => S.frun?.busy === false);
  assert.equal(open(), "brief");
});
