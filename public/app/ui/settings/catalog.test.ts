/* A card says only what the app does with the service. Run: node --test public/app/ui/settings/catalog.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { aboutOf } from "./catalog.ts";

test("a messaging service whose replies never reach the Inbox does not promise to read them", () => {
  const { says } = aboutOf("messaging/unipile", "");
  assert.doesNotMatch(says, /reads the replies/i);
  assert.match(says, /not .*Inbox/);
});
