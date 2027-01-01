/* What the demo may send (demo.ts): it reads, and signs out; it writes nothing and asks no paid service.
   Run: node --test public/app/ui/demo.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { asksServer, demoSends } from "./demo.ts";

test("the demo reads and signs out; every other request stays in the browser", () => {
  for (const [method, url, goes] of [
    ["GET", "/api/v3/boot/app", true],
    ["POST", "/api/auth/sign-out", true],
    ["POST", "/api/v3/ai/write-message", false],
    ["POST", "/api/v3/people-search/run", false],
    ["PUT", "/api/v3/state/x.needs", false],
    ["POST", "/api/v3/x?to=/api/auth/sign-out", false]
  ] as const)
    assert.equal(demoSends(method, url), goes, `${method} ${url}`);
});

test("the demo of a website answers what the app's server would, and lets its own files and other addresses through", () => {
  Object.defineProperty(globalThis, "location", {
    value: new URL("https://example.com/demo/?nostore=1"),
    configurable: true
  });
  for (const [url, server] of [
    ["/api/v3/boot/app", true],
    ["https://example.com/api/screens/team", true],
    ["/connectors/crm/sample/connect-window.js", true],
    ["/demo/assets/people.js", false],
    ["/demo/?to=/api/v3/boot", false],
    ["https://example.org/api/v3/boot", false],
    ["blob:https://example.com/1", false]
  ] as const)
    assert.equal(asksServer(url), server, url);
});
