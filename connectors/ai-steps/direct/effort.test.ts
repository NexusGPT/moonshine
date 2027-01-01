/* How long the model is asked to think: short unless the server says otherwise, and not at all for a model that refuses the word.
   Invented data only, over the stand-in on 127.0.0.1. Run: node --test connectors/ai-steps/direct/effort.test.ts */
import assert from "node:assert/strict";
import { after, beforeEach, test } from "node:test";
import { readStep } from "../../../server/ai/step.ts";
import create, { ENV } from "./index.ts";
import { type StandInRequest, startChatStandIn } from "./tests/chat-stand-in.ts";

const s = await startChatStandIn(),
  echo = readStep("fixture-echo");
after(() => s.close());
beforeEach(() => {
  s.calls.length = 0;
  s.answerWith(() => null);
});
const efforts = () => s.calls.map(c => JSON.parse(JSON.stringify(c.body)).reasoning_effort ?? null),
  effortOf = (r: StandInRequest) => JSON.parse(JSON.stringify(r.body)).reasoning_effort;
const runner = (model: string, more: { [name: string]: string } = {}) => {
  const r = create({
    env: { [ENV.address]: s.url, [ENV.key]: "invented-key-4821", [ENV.model]: model, ...more }
  });
  return () =>
    r.run({
      step: "fixture-echo",
      prompt: echo.prompt,
      input: { text: "invented" },
      inputSchema: echo.inputSchema,
      outputSchema: echo.outputSchema,
      cases: echo.cases
    });
};
const refused = { status: 400, body: { error: { message: "invented: unknown parameter" } } };

test("the model thinks a short time unless the server's setting says otherwise; set but empty, nothing is said", async () => {
  await runner("invented-a")();
  await runner("invented-a", { [ENV.effort]: "high" })();
  await runner("invented-a", { [ENV.effort]: "" })();
  assert.deepEqual(efforts(), ["low", "high", null]);
});

test("a model that refuses the effort is asked again without it, and from then on without it; another model still gets it", async () => {
  s.answerWith(r => (effortOf(r) && JSON.stringify(r.body).includes("invented-b") ? refused : null));
  const run = runner("invented-b");
  assert.deepEqual(await run(), { output: { echo: "invented" }, sample: false });
  assert.deepEqual(efforts(), ["low", null]);
  await run();
  assert.deepEqual(efforts(), ["low", null, null], "the second step asks once");
  await runner("invented-c")();
  assert.equal(efforts().at(-1), "low");
});

test("a 400 with another cause is said as it is, and the effort is not taken for it; a refused key is not asked twice", async () => {
  const run = runner("invented-d");
  s.answerWith(() => refused);
  await assert.rejects(run(), /refused the request/);
  s.answerWith(() => null);
  await run();
  assert.deepEqual(efforts(), ["low", null, "low"]);
  s.answerWith(() => ({ status: 401, body: {} }));
  await assert.rejects(run(), /refused the key/);
  assert.equal(s.calls.length, 4);
});
