/* The app page shows Opening Moonshine while it boots. Welcome does not.
   Run: node --test public/app/ui/opening.test.ts */

import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, "../../..");
const APP = readFileSync(path.join(here, "index.html"), "utf8");
const WELCOME = readFileSync(path.join(ROOT, "public/app/welcome/index.html"), "utf8");

test("the app page shows Opening Moonshine inside #app", () => {
  assert.match(APP, /<div id="app"><p id="opening" role="status">Opening Moonshine…<\/p><\/div>/);
});

test("Welcome does not show Opening Moonshine", () => {
  assert.doesNotMatch(WELCOME, /Opening Moonshine…/);
});

test("the built app page keeps the opening line", () => {
  const built = path.join(ROOT, "dist/app/ui/index.html");
  if (!existsSync(built)) return;
  const html = readFileSync(built, "utf8");
  assert.match(html, /Opening Moonshine…/);
  assert.match(html, /role="status"/);
});
