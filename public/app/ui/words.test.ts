/* The names of the outside services in the sentences of a screen (public/app/ui/words.ts, APPSERVICE), from the start answer.
   Invented data only. Run: node --test public/app/ui/words.test.ts */
import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { scriptOf } from "../../../scripts/lib/module-as-script.ts";
import type { BootConnector } from "./store.ts";

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), "words.ts");
/** The names a page reads once the start answer said this of its people search and its messaging. */
function names(search: BootConnector, messaging: BootConnector) {
  const {
    search: s,
    searchHead,
    messaging: m,
    messagingHead
  } = read({ connectors: { "people-search": search, messaging } });
  return [s, searchHead, m, messagingHead];
}
function read(app: object) {
  const page: { [name: string]: unknown } = { APPBOOT: { app } };
  vm.runInContext(scriptOf(FILE), vm.createContext({ window: page, console }));
  return Object(page.APPSERVICE);
}
const search = { name: "sample", label: "Sample people search" };
const messaging = { name: "dry-run", label: "Practice" };
const NEUTRAL = ["the people search", "People search", "messaging", "Messaging"];

test("a service nobody chose is not named: a sentence says what it is", () => {
  assert.deepEqual(names({ ...search, state: "none" }, { ...messaging, state: "none" }), NEUTRAL);
});

test("a service in use is named, the sample agency's too, and one that waits for its key", () => {
  const agency = names({ ...search, state: "ready", sample: true }, { ...messaging, state: "ready", sample: true });
  assert.deepEqual(agency, ["Sample people search", "Sample people search", "Practice", "Practice"]);
  const picked = names({ name: "harbour", label: "Harbour", state: "waiting" }, { ...messaging, state: "none" });
  assert.deepEqual(picked, ["Harbour", "Harbour", "messaging", "Messaging"]);
  assert.deepEqual(
    names({ name: "harbour", label: "Harbour" }, messaging)[0],
    "Harbour",
    "a start answer with no state"
  );
});

test("a channel labelled with the plain word itself has no name to say, so nobody reads Email from E-mail", () => {
  const labelled = (email: string, network: string) => {
    const channels = [
        { id: "email", label: email },
        { id: "network", label: network }
      ],
      { email: e, network: n, networkHead } = read({ messaging: { channels } });
    return [e, n, networkHead];
  };
  assert.deepEqual(labelled("E-mail", "Network"), ["e-mail", "the network", "Network"]);
  assert.deepEqual(labelled("Postbox", "Linkhall"), ["Postbox", "Linkhall", "Linkhall"]);
});

test("a mailbox is asked for only where the messaging service in use writes e-mails", () => {
  const mails = (id: string, sample = false) =>
    read({ connectors: { messaging: { ...messaging, state: "ready", sample } }, messaging: { channels: [{ id }] } })
      .mails;
  assert.deepEqual([mails("email"), mails("network"), mails("email", true)], [true, false, false]);
});

test("the whole profile of a person is offered only where the start answer says the people search reads it", () => {
  const offered = (search?: object) => read({ search }).searchProfiles;
  assert.deepEqual([offered({ profiles: true }), offered({ profiles: false }), offered()], [true, false, false]);
});

test("the score of the people search is the one shown only while no AI reads the people", () => {
  const shown = (ai?: object) =>
    read({ search: { scores: true }, connectors: ai ? { "ai-steps": ai } : {} }).searchScores;
  assert.deepEqual(
    [shown(), shown({ state: "none" }), shown({ state: "waiting" }), shown({ state: "ready", sample: true })],
    [true, true, true, true]
  );
  assert.equal(shown({ state: "ready" }), false, "with an AI, the criteria and Calibrate give the score");
});
