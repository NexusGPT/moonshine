/* A page's stylesheet stays in its page: a rule that begins with a part every page shares (.mt, .ms-, .lb-, .gl-) and names no
   class of its own before it would also dress the other pages once its page had been open. */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const UI = join(import.meta.dirname, "..", "public", "app", "ui");
/* the sheets of the parts and of the frame themselves: theirs is to dress every page */
const SHARED = ["table/", "shell/", "say/", "app.css", "screen.css", "phone.css", "touch.css"];
const PART = /^(mt|ms|lb|gl)(-|$)/;

/** every selector of a sheet, the lists split, the rules inside @media and @supports too */
export function selectors(css: string) {
  const out: string[] = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  let prelude = "",
    skip = 0;
  for (const ch of text) {
    if (ch === "{") {
      const head = prelude.trim();
      /* inside a style rule or a @keyframes nothing is a selector of the page */
      if (skip || /^@(-\w+-)?(keyframes|font-face)/.test(head)) skip++;
      else if (!head.startsWith("@")) {
        out.push(...split(head));
        skip = 1;
      }
      prelude = "";
    } else if (ch === "}") {
      if (skip) skip--;
      prelude = "";
    } else if (ch === ";") prelude = "";
    else prelude += ch;
  }
  return out;
}
/** a list of selectors, split at the commas that stand in no bracket */
function split(list: string) {
  const out = [""];
  let deep = 0;
  for (const ch of list) {
    if (ch === "(" || ch === "[") deep++;
    if (ch === ")" || ch === "]") deep--;
    if (ch === "," && !deep) out.push("");
    else out[out.length - 1] += ch;
  }
  return out.map(s => s.trim().replace(/\s+/g, " ")).filter(Boolean);
}
/** whether a selector begins with a shared part that nothing of the page's own holds in */
export function leaks(selector: string) {
  let first = "",
    deep = 0;
  for (const ch of selector) {
    if (ch === "(" || ch === "[") deep++;
    if (ch === ")" || ch === "]") deep--;
    if (!deep && /[\s>+~]/.test(ch)) {
      if (first) break;
    } else first += ch;
  }
  /* what stands in brackets only narrows: the classes of the compound itself say whose it is */
  const bare = first.replace(/\([^()]*(\([^()]*\))?[^()]*\)|\[[^\]]*\]/g, "");
  const classes = [...bare.matchAll(/\.([\w-]+)/g)].map(m => m[1] ?? "");
  return classes.length > 0 && classes.every(c => PART.test(c));
}

test("the check sees a rule that leaks and lets one that is held pass", () => {
  const css = `.sq .mt td, .mt-card .sq-strip { a: b } @media (max-width: 9px) { .ms-head.pg-h { a: b }\n .ms-bar:has(.x) b { a: b } }`;
  assert.deepEqual(selectors(css).filter(leaks), [".mt-card .sq-strip", ".ms-bar:has(.x) b"]);
});

test("no page's stylesheet holds a rule that dresses a shared part of every page", () => {
  const found: string[] = [];
  for (const file of readdirSync(UI, { recursive: true, encoding: "utf8" })) {
    if (!file.endsWith(".css") || SHARED.some(s => file === s || (s.endsWith("/") && file.startsWith(s)))) continue;
    for (const s of selectors(readFileSync(join(UI, file), "utf8")).filter(leaks)) found.push(`${file}: ${s}`);
  }
  assert.deepEqual(found, [], "give each a class of its page first, as .sq .mt …");
});
