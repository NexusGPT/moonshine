/* Builds the screens of public/ into dist/, which server/server.ts serves; `pnpm dev` serves them as they are edited.
   `pnpm run build:demo` makes the demo alone, as plain files for a website: dist-demo/, to be served under /demo/ with no server behind
   it (public/app/ui/demo.ts says what it then answers by itself). */
import { cpSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { defineConfig } from "vite";

const APP = process.env.MOONSHINE_URL ?? "http://127.0.0.1:4000";

/** Files the screens load by address while they run: copied as they are. */
const AS_IS = ["app/_vendor", "app/_kit/connect-kit.js", "app/_kit/connect-kit-answers.js"];

/** The icon set cut to the icons whose name stands anywhere in the screens: 1,737 are in the file, about 300 are used. */
function usedIcons() {
  const all: { lucide?: { icons: { [name: string]: unknown } } } = {};
  runInNewContext(readFileSync("public/app/_vendor/lucide.min.js", "utf8"), all);
  const words = new Set<string>();
  for (const f of readdirSync("public/app", { recursive: true, encoding: "utf8" }))
    if (/\.(ts|tsx|js|html)$/.test(f) && !f.includes("_vendor"))
      for (const [w] of readFileSync(`public/app/${f}`, "utf8").matchAll(/[a-z][a-z0-9]*(?:-[a-z0-9]+)*/g))
        words.add(w.replace(/(?:^|-)(\w)/g, (_, c: string) => c.toUpperCase()));
  const used = Object.entries(all.lucide?.icons ?? {}).filter(([name]) => words.has(name));
  return `/* lucide v0.460.0, ISC licence (lucide-LICENSE.txt) */\nwindow.lucide={icons:${JSON.stringify(Object.fromEntries(used))}};`;
}

/** The page of the demo: at the top of its folder, out of the search engines, and in the sample mode from its first line. */
const demoPage = (html: string) =>
  html.replace('src="../_vendor/', 'src="/demo/app/_vendor/').replace(
    "<title>Moonshine</title>",
    `<title>Moonshine demo</title>
<meta name="robots" content="noindex">
<link rel="icon" href="/demo/mark.svg">
<script src="/demo/start.js"></script>`
  );
/** Every address of the demo says nostore=1, which is what makes it the demo (store.ts). */
const DEMO_START = `const u = new URL(location.href);
if (u.searchParams.get("nostore") !== "1" || u.searchParams.has("store")) {
  u.searchParams.delete("store");
  u.searchParams.set("nostore", "1");
  history.replaceState(history.state, "", u);
}
`;

export default defineConfig(({ mode }) => ({
  base: mode === "demo" ? "/demo/" : "/",
  root: "public",
  publicDir: false,
  build: {
    outDir: mode === "demo" ? "../dist-demo" : "../dist",
    emptyOutDir: true,
    manifest: mode !== "demo",
    target: "es2022",
    rolldownOptions: {
      /* Astryx marks its files "use client" for server-rendering frameworks; here every file runs in the browser */
      onLog: (level, log, print) => log.code !== "MODULE_LEVEL_DIRECTIVE" && print(level, log),
      input: (mode === "demo" ? ["ui"] : ["ui", "welcome"]).map(
        p => `${import.meta.dirname}/public/app/${p}/index.html`
      )
    }
  },
  server: { proxy: { "/api": APP, "/connectors": APP, "/brand": APP } },
  plugins: [
    {
      name: "copy-as-is",
      apply: "build",
      closeBundle() {
        const out = mode === "demo" ? "dist-demo" : "dist";
        for (const f of AS_IS) cpSync(`public/${f}`, `${out}/${f}`, { recursive: true });
        writeFileSync(`${out}/app/_vendor/lucide.min.js`, usedIcons());
        if (mode !== "demo") return;
        writeFileSync("dist-demo/index.html", demoPage(readFileSync("dist-demo/app/ui/index.html", "utf8")));
        rmSync("dist-demo/app/ui", { recursive: true });
        writeFileSync("dist-demo/start.js", DEMO_START);
        cpSync("brand/mark-16.svg", "dist-demo/mark.svg");
      }
    }
  ]
}));
