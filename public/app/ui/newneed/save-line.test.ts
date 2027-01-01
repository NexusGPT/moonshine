/* The line of New need about a need that is not saved: it says why, and who is signed out can sign in. Invented data only.
   Run: node --test public/app/ui/newneed/save-line.test.ts */
import "../../../../scripts/lib/load-tsx.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { emptyPage } from "../../../../scripts/lib/load-tsx.ts";

emptyPage();
const { SaveLine } = await import("./save-line.tsx"),
  { SIGNED_OUT } = await import("../store-flush.ts");

test("a need that is not saved says why, and only who is signed out is offered Sign in", () => {
  const out = renderToStaticMarkup(
      createElement(SaveLine, { fail: { ok: false, reason: "signed-out", line: SIGNED_OUT } })
    ),
    refused = renderToStaticMarkup(
      createElement(SaveLine, { fail: { ok: false, reason: "refused", line: "Not saved: Too long." } })
    );
  assert.ok(out.includes(SIGNED_OUT) && out.includes('role="alert"'));
  assert.match(out, /data-s-signin/);
  assert.ok(refused.includes("Not saved: Too long."));
  assert.doesNotMatch(refused, /data-s-signin/);
});
