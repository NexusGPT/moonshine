/* What an answer of the writing step may do on a screen (public/app/ui/ai-draft.ts). Invented data only.
   Run: node --test public/app/ui/ai-draft.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { stepReason } from "../../../server/app/routes/v3/_ai-map.ts";
import { ConnectorError } from "../../../server/connectors/errors.ts";
import { draftOf, draftToShow, noAi, notReached } from "./ai-draft.ts";

test("a sample answer is no draft: no AI is connected", () => {
  assert.deepEqual(draftOf({ text: "Hello Ysolde, a letter to an invented person.", sample: true }), { none: "no-ai" });
});

test("an answer of an AI gives its text and its subject", () => {
  assert.deepEqual(draftOf({ text: " Hi ", subject: "A role", sample: false }), { text: "Hi", subject: "A role" });
  assert.deepEqual(draftOf({ text: "Hi" }), { text: "Hi", subject: null });
});

test("no text, another shape or nothing at all is not read", () => {
  for (const answer of [{ text: "  ", sample: false }, { text: 4 }, { subject: "A role" }, "Hi", [], null, undefined])
    assert.deepEqual(draftOf(answer), { none: "unread" }, JSON.stringify(answer));
});

test("the server's refusal while no AI is connected is told from an AI that does not answer", () => {
  const said = (code: "not-connected" | "unavailable") =>
    new Error(stepReason(new ConnectorError(code, "invented"), "write-message", 1000));
  assert.deepEqual(draftOf(said("not-connected")), { none: "no-ai" });
  assert.deepEqual(draftOf(said("unavailable")), { none: "unread" });
});

test("a box that is sent only by hand may show the sample agency's letter, and always as a sample", () => {
  assert.deepEqual(draftToShow({ text: "Hello Ysolde", sample: true }), { text: "Hello Ysolde", sample: true });
  assert.deepEqual(draftToShow({ text: "Hi", sample: false }), { text: "Hi", sample: false });
  assert.deepEqual(draftToShow({ sample: true }), { none: "unread" });
  assert.deepEqual(draftToShow(null), { none: "unread" });
});

test("while the start answer is not there the screen does not say that no AI is connected", () => {
  assert.equal(noAi(), false);
});

test("an AI that gives no answer: a sample is spoken of only where one is in the box, never to a person with their own data", () => {
  assert.equal(notReached(false, "message"), "AI not reached: write the message yourself");
  assert.equal(notReached(false, "reply"), "AI not reached: write the reply yourself");
  assert.equal(notReached(true, "message"), "AI not reached: sample shown");
});
