/* The store is made by its start(), which main.ts calls. A file that reads it while it loads can load first: it then keeps "no store" for
   good and writes to memory only, and what a person wrote is gone at the next load of the page, with no word said. So no file reads the
   store outside a function.
   Run: node --test public/app/ui/read-at-load.test.ts */
import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import ts from "typescript";

const ROOT = path.resolve(import.meta.dirname, "..");
/* main.ts starts the store itself, in its order */
const FILES = globSync("**/*.{ts,tsx}", { cwd: ROOT }).filter(f => !/\.test\.tsx?$|^ui\/main\.ts$/.test(f));

/** the lines that name the store and run while the file loads */
export function readAtLoad(name: string, code: string) {
  const file = ts.createSourceFile(name, code, ts.ScriptTarget.Latest, true),
    found: string[] = [];
  const walk = (n: ts.Node) => {
    if (ts.isFunctionLike(n) || ts.isTypeNode(n) || ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) return;
    if (ts.isIdentifier(n) && n.text === "AppStore" && !(ts.isVariableDeclaration(n.parent) && n.parent.name === n))
      found.push(`${name}:${file.getLineAndCharacterOfPosition(n.getStart(file)).line + 1}`);
    ts.forEachChild(n, walk);
  };
  file.statements.forEach(walk);
  return found;
}

test("the check sees a store kept at load, and lets one read in a function pass", () => {
  assert.deepEqual(readAtLoad("a.ts", "const ST = AppStore || null;"), ["a.ts:1"]);
  assert.deepEqual(readAtLoad("a.ts", "export const ui = () => AppStore.get('k');"), []);
});

test("no file keeps the store while it loads", () => {
  assert.ok(FILES.length > 100);
  assert.deepEqual(
    FILES.flatMap(f => readAtLoad(f, readFileSync(path.join(ROOT, f), "utf8"))),
    []
  );
});
