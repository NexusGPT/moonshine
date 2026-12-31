/* Who asked not to be written to again, as the page reads the server's record (do-not-write.ts): the person is found by their LinkedIn
   handle, the way the server finds them, and a record somebody lifted no longer holds. Invented data only.
   Run: node --test public/app/ui/do-not-write.test.ts */

import assert from "node:assert/strict";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { handleOfValue } from "../../../server/app/found/identity.ts";
import { handleAt, liftOf, personOf, refusalOf, refusals, refusedNow, sourceOf } from "./do-not-write.ts";
import { AppStore, start as startStore } from "./store.ts";

const at = (h: string) => ({ linkedin: `https://www.linkedin.com/in/${h}` });
const REPLY = { name: "Ada Invented", at: "2026-12-20T09:00:00.000Z", words: "Please do not write to me again." };

test("the page reads the handle of an address as the server does", () => {
  for (const address of [
    "https://www.linkedin.com/in/Ada-Invented",
    "linkedin.com/in/ada-invented/",
    "https://be.linkedin.com/in/ada-invented?locale=nl",
    "https://www.linkedin.com/in/ay%C5%9Fe-invented",
    "https://www.linkedin.com/in/bad%ZZ",
    "https://www.linkedin.com/company/invented",
    ""
  ])
    assert.equal(handleAt(address), handleOfValue(address), address);
});

test("a person who asked is refused until somebody lifts it; both keep who, when and why", () => {
  const { window } = new JSDOM("<!doctype html><body></body>", { url: "http://localhost/?nostore=1" });
  for (const [name, value] of Object.entries({ window, document: window.document, location: window.location }))
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  startStore();
  const kept = AppStore.get("x.refusals", () => ({}), 1);
  Object.assign(kept, {
    "ada-invented": REPLY,
    "bo-invented": {
      ...REPLY,
      name: "Bo Invented",
      at: "2026-12-21T09:00:00.000Z",
      by: "Ines Example",
      lifted: { at: "2026-12-22T09:00:00.000Z", by: "Lena Example", why: "He asked for the details himself" }
    }
  });
  assert.equal(refusedNow(at("Ada-Invented")), true);
  assert.equal(refusedNow(at("bo-invented")), false, "lifted");
  assert.equal(refusedNow(at("constructor")), false);
  assert.equal(refusedNow({ linkedin: null }), false);
  assert.equal(refusalOf(at("bo-invented"))?.lifted?.why, "He asked for the details himself");
  assert.deepEqual(
    refusals().map(x => x.key),
    ["bo-invented", "ada-invented"],
    "the newest first"
  );
  /* someone of the CRM with no LinkedIn address: kept, and named to the server, by their id in the app */
  const cy = { id: "candidate:9", linkedin: null };
  assert.deepEqual([refusedNow(cy), personOf(cy)], [false, "app:candidate:9"]);
  assert.equal(personOf({ ...cy, ...at("cy-invented") }), "https://www.linkedin.com/in/cy-invented");
  Object.assign(kept, { "app:candidate:9": { ...REPLY, at: "2026-12-01T09:00:00.000Z", by: "Ines Example" } });
  assert.equal(refusedNow(cy), true);
  assert.equal(refusedNow({ ...cy, ...at("cy-invented") }), true, "their LinkedIn address became known since");
  assert.equal(
    personOf({ ...cy, ...at("cy-invented") }),
    "app:candidate:9",
    "the record that holds is the one to lift"
  );
  const [bo, ada] = refusals().map(x => x.r);
  assert.equal(sourceOf(ada), "Their reply, 20 December 2026");
  assert.equal(sourceOf(bo), "Noted by Ines Example, 21 December 2026");
  assert.equal(liftOf(bo), "Lifted by Lena Example, 22 December 2026");
});
