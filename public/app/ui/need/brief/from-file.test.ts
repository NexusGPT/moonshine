/* A file fills an empty job text, and never one typed while it was read. Invented data only.
   Run: node --test public/app/ui/need/brief/from-file.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { fillFrom } from "./from-file.ts";

const file = (words: string, name = "role.txt") => new File([words], name, { type: "text/plain" });

test("the words of a file fill an empty text", async () => {
  const put: string[] = [];
  assert.equal(
    await fillFrom(
      file("Invented role\n"),
      () => "",
      t => put.push(t)
    ),
    "filled"
  );
  assert.deepEqual(put, ["Invented role"]);
});

test("a text typed while the file is read stays", async () => {
  const put: string[] = [];
  let typed = "";
  const done = fillFrom(
    file("Invented role"),
    () => typed,
    t => put.push(t)
  );
  typed = "My own words";
  assert.equal(await done, "kept");
  assert.deepEqual(put, []);
});

test("a file with no words that can be read changes nothing", async () => {
  const put: string[] = [];
  assert.equal(
    await fillFrom(
      new File(["x"], "picture.png"),
      () => "",
      t => put.push(t)
    ),
    "unread"
  );
  assert.deepEqual(put, []);
});
