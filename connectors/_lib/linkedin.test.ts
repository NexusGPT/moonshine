/* One LinkedIn profile, however its address is written (linkedin.ts). The profiles are invented.
   Run: node --test connectors/_lib/linkedin.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { handleOf } from "./linkedin.ts";

test("one profile has one handle, however its address is written", () => {
  for (const address of [
    "https://www.linkedin.com/in/inv-ada-quill",
    "https://fr.linkedin.com/in/inv-ada-quill/",
    "linkedin.com/in/INV-ADA-QUILL?x=1",
    "https://www.linkedin.com/in/inv-ada-quill#about"
  ])
    assert.equal(handleOf(address), "inv-ada-quill", address);
  assert.equal(
    handleOf("https://www.linkedin.com/in/ren%C3%A9e-inv"),
    handleOf("https://www.linkedin.com/in/renée-inv")
  );
});

test("another page, another text or no address has none", () => {
  for (const other of ["https://www.linkedin.com/company/brivane", "Ada Quill", "", null, undefined])
    assert.equal(handleOf(other), null, String(other));
});
