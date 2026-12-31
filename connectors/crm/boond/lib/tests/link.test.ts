/* Which way the kept key of a BoondManager connection goes (link.ts). Every value is invented.
   Run: node --test connectors/crm/boond/lib/tests/link.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { linkOf } from "../link.ts";

/** As the window packs its boxes (pack() of public/app/_kit/connect-kit.js). */
const pack = (...values: string[]) => values.map(encodeURIComponent).join("|");

test("the key of the window says which way it goes, with its values", () => {
  assert.deepEqual(linkOf(pack("direct", "ct-1", "ut-1", "ck-1")), {
    kind: "direct",
    clientToken: "ct-1",
    userToken: "ut-1",
    clientKey: "ck-1"
  });
  assert.deepEqual(linkOf(pack("nexus", "https://nexus.example.test", "tool-1", "cred-1", "key-1")), {
    kind: "nexus",
    address: "https://nexus.example.test",
    toolId: "tool-1",
    credentialId: "cred-1",
    key: "key-1"
  });
  assert.deepEqual(linkOf(pack("nexus", "", "tool-1", "cred-1", "key-1")), {
    kind: "nexus",
    address: null,
    toolId: "tool-1",
    credentialId: "cred-1",
    key: "key-1"
  });
});

test("a value pasted with a space or a line end around it is the value", () => {
  assert.deepEqual(linkOf(pack("direct", " ct-1\n", "ut-1", "ck-1 ")), {
    kind: "direct",
    clientToken: "ct-1",
    userToken: "ut-1",
    clientKey: "ck-1"
  });
});

test("a plain key is a Nexus key whose ids are the server's; no key is none", () => {
  assert.deepEqual(linkOf("invented-nexus-key"), { kind: "server", key: "invented-nexus-key" });
  for (const none of [null, undefined, "", "  "]) assert.deepEqual(linkOf(none), { kind: "server", key: null });
});

test("a key that is there and does not hold is broken, never read as another kind of key", () => {
  for (const bad of [
    "direct|a|b",
    pack("direct", "a", "", "c"),
    pack("other", "a", "b", "c"),
    pack("nexus", "tool", "cred", "key"),
    "direct|%|b|c"
  ])
    assert.deepEqual(linkOf(bad), { kind: "broken" }, bad);
});
