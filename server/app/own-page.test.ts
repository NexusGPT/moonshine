/* The answers a page starts from go out compressed to the app's own page, and to nobody else (own-page.ts).
   Run: node --test server/app/own-page.test.ts */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { createAppRouter, DEFAULT_ROUTE_ROOTS } from "./router.ts";
import { createDatabase } from "./db/index.ts";
import { TEST_SERVER } from "./db/test-server.ts";
import { portOf } from "../port-of.ts";

const PEOPLE = Array.from({ length: 400 }, (_, i) => ({ id: `p-${i}`, name: `Invented Person ${i}` }));
const root = mkdtempSync(path.join(tmpdir(), "ms-own-page-"));
const db = createDatabase({ connectionString: TEST_SERVER, applicationName: "own-page-test" });
let server: http.Server;
before(async () => {
  writeFileSync(
    path.join(root, "answers.mjs"),
    `const people = ${JSON.stringify(PEOPLE)};
     export const routes = [
       { method: "GET", path: "/api/start", ownPage: true, handler: () => ({ people }) },
       { method: "GET", path: "/api/small", ownPage: true, handler: () => ({ people: [] }) },
       { method: "GET", path: "/api/refused", ownPage: true, handler: ctx => ctx.fail("invalid", "x".repeat(4000)) },
       { method: "GET", path: "/api/search", handler: ctx => ({ asked: ctx.query.get("q"), people }) }
     ];`
  );
  const app = await createAppRouter({ db, roots: [root] });
  server = http.createServer((q, s) => void app.handle(q, s, new URL(q.url ?? "/", "http://x")));
  await new Promise<void>(ok => server.listen(0, "127.0.0.1", () => ok()));
});
after(async () => {
  server.closeAllConnections();
  server.close();
  await db.close();
  rmSync(root, { recursive: true });
});

/** One answer as it came over the wire (fetch would open it). */
const ask = (address: string, headers: http.OutgoingHttpHeaders) =>
  new Promise<{ headers: http.IncomingHttpHeaders; body: Buffer }>((ok, no) =>
    http
      .get(`http://127.0.0.1:${portOf(server)}${address}`, { headers }, res => {
        const parts: Buffer[] = [];
        res.on("data", d => parts.push(d));
        res.on("end", () => ok({ headers: res.headers, body: Buffer.concat(parts) }));
      })
      .on("error", no)
  );
const BROWSER = { "accept-encoding": "gzip, deflate, br" };
const OWN = { ...BROWSER, "sec-fetch-site": "same-origin" };

test("the app's own page gets the start answer compressed, and reads the same data in it", async () => {
  const plain = await ask("/api/start", BROWSER);
  const br = await ask("/api/start", OWN);
  const gz = await ask("/api/start", { ...OWN, "accept-encoding": "gzip" });
  assert.equal(br.headers["content-encoding"], "br");
  assert.equal(gz.headers["content-encoding"], "gzip");
  for (const body of [plain.body, zlib.brotliDecompressSync(br.body), zlib.gunzipSync(gz.body)])
    assert.deepEqual(JSON.parse(body.toString()), { people: PEOPLE });
  for (const r of [br, gz]) assert.ok(r.body.length < plain.body.length / 2, `${r.body.length}`);
  for (const r of [plain, br, gz]) {
    assert.equal(r.headers.vary, "Accept-Encoding, Sec-Fetch-Site");
    assert.equal(r.headers["cache-control"], "no-store");
  }
});

test("another site, or a caller that does not say who asks, gets it as it is", async () => {
  for (const site of ["cross-site", "same-site", "none", undefined]) {
    const r = await ask("/api/start", site ? { ...BROWSER, "sec-fetch-site": site } : BROWSER);
    assert.equal(r.headers["content-encoding"], undefined, site);
    assert.equal(r.body.toString(), JSON.stringify({ people: PEOPLE }), site);
  }
});

test("only the two answers a page starts from say so: any other, a refusal and a small one go out as they are", async () => {
  for (const address of ["/api/search?q=Invented", "/api/refused", "/api/small"])
    assert.equal((await ask(address, OWN)).headers["content-encoding"], undefined, address);
  /* a route added here needs its own look: does its answer repeat anything of the request? */
  const said = DEFAULT_ROUTE_ROOTS.filter(dir => existsSync(dir)).flatMap(dir =>
    readdirSync(dir, { recursive: true, encoding: "utf8" })
      .filter(f => f.endsWith(".ts"))
      .flatMap(f => readFileSync(path.join(dir, f), "utf8").match(/path: .*\n\s*ownPage: true|ownPage/g) ?? [])
  );
  assert.deepEqual(said.map(t => t.match(/\/api[^"]*/)?.[0]).sort(), ["/api/v3/boot", "/api/v3/state"]);
});

test("the same data has another length each time", async () => {
  const lengths = new Set<number>();
  for (let i = 0; i < 40; i += 1) lengths.add((await ask("/api/start", OWN)).body.length);
  assert.ok(lengths.size > 10, `${lengths.size} lengths in 40 answers`);
});
