/* Lets a test import a screen's .tsx file and draw it: Node runs .ts as it is and knows neither .tsx nor .css. Import this file
   first, then the screen with `await import(...)`, so that the hook and the page are there when the screen loads. */
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createRequire, registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { timersEndWithTests } from "./page-timers.ts";

/* among the packages, not in the machine's shared folder: what is kept here is run */
const KEPT = fileURLToPath(new URL("../../node_modules/.cache/tsx/", import.meta.url)),
  require = createRequire(import.meta.url),
  { version }: { version: string } = require("typescript/package.json");

/** A screen as Node can run it. Every test file is a process of its own and the compiler is slow to load, so the first one keeps the
    text for the others, under the hash of all it is made from. */
function translated(file: string) {
  const source = readFileSync(file, "utf8"),
    kept = path.join(KEPT, `${createHash("sha256").update(version).update(source).digest("hex")}.js`);
  try {
    return readFileSync(kept, "utf8");
  } catch {
    const ts: typeof import("typescript") = require("typescript"),
      { outputText } = ts.transpileModule(source, {
        compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 }
      }),
      /* moved into place whole: another process may read it at once */
      part = `${kept}.${randomUUID()}`;
    mkdirSync(KEPT, { recursive: true });
    writeFileSync(part, outputText);
    renameSync(part, kept);
    return outputText;
  }
}

/** The design system names its own files in full. Node would read its long package.json again for each of them. */
const OF_ASTRYX = /\/@astryxdesign\/core\/dist\/.*\.js$/;

registerHooks({
  resolve(specifier, context, next) {
    const { parentURL } = context;
    if (!parentURL || !/^\.\.?\/.*\.js$/.test(specifier) || !OF_ASTRYX.test(parentURL)) return next(specifier, context);
    return { url: new URL(specifier, parentURL).href, format: "module", shortCircuit: true };
  },
  load(url, context, next) {
    if (url.endsWith(".css")) return { format: "module", source: "", shortCircuit: true };
    if (url.endsWith(".tsx")) return { format: "module", source: translated(fileURLToPath(url)), shortCircuit: true };
    return next(url, context);
  }
});

/** An empty page under the test: what a browser gives a screen and Node does not have. */
export function emptyPage() {
  timersEndWithTests();
  const { window } = new JSDOM(`<!doctype html><body><div id="view"></div></body>`, {
    url: "http://localhost/",
    pretendToBeVisual: true
  });
  const put = (name: string, value: unknown) =>
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  for (const name of Object.getOwnPropertyNames(window))
    if (!(name in globalThis)) put(name, Reflect.get(window, name));
  /* jsdom loads no font and matches no media query */
  put("matchMedia", (media: string) => ({ media, matches: false, addEventListener() {}, removeEventListener() {} }));
  Object.defineProperty(window.document, "fonts", { value: { load: async () => [], ready: Promise.resolve() } });
  put("window", window);
  put("navigator", window.navigator);
  return window;
}
