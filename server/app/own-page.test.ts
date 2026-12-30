/* The answers a page starts from go out compressed to the app's own page, and to nobody else (own-page.ts).
   Run: node --test server/app/own-page.test.ts */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import http from "node:http";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import zlib from "node:zlib";
import { createAppRouter, DEFAULT_ROUTE_ROOTS } from "./router.ts";
import { forOwnPage, STEP } from "./own-page.ts";
import { createDatabase } from "./db/index.ts";
import { TEST_SERVER } from "./db/test-server.ts";
import { portOf } from "../port-of.ts";

const PEOPLE = Array.from({ length: 2000 }, (_, i) => ({ id: `p-${i}`, name: `Invented Person ${i}` }));
const DOCS = { data: PEOPLE, "x.needs": [{ t: "Reseñas d’été (invented)" }], empty: null };
const root = mkdtempSync(path.join(tmpdir(), "ms-own-page-"));
const db = createDatabase({ connectionString: TEST_SERVER, applicationName: "own-page-test" });
let server: http.Server;
before(async () => {
  writeFileSync(
    path.join(root, "answers.mjs"),
    `const docs = ${JSON.stringify(DOCS)};
     export const routes = [
       { method: "GET", path: "/api/start", ownPage: true, handler: () => ({ status: 200, docs, gone: undefined, me: "Zoë Vlaamsé (invented)" }) },
       { method: "GET", path: "/api/small", ownPage: true, handler: () => ({ docs: {} }) },
       { method: "GET", path: "/api/refused", ownPage: true, handler: ctx => ctx.fail("invalid", "x".repeat(4000)) },
       { method: "GET", path: "/api/search", handler: ctx => ({ asked: ctx.query.get("q"), docs }) }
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
  const packed = await ask("/api/start", OWN);
  assert.equal(packed.headers["content-encoding"], "gzip");
  assert.equal(zlib.gunzipSync(packed.body).toString().trimEnd(), plain.body.toString());
  assert.deepEqual(JSON.parse(plain.body.toString()), { status: 200, docs: DOCS, me: "Zoë Vlaamsé (invented)" });
  assert.ok(packed.body.length < plain.body.length / 2, `${packed.body.length}`);
  for (const r of [plain, packed]) {
    assert.equal(r.headers.vary, "Accept-Encoding, Sec-Fetch-Site");
    assert.equal(r.headers["cache-control"], "no-store");
  }
  const old = await ask("/api/start", { ...OWN, "accept-encoding": "br" });
  assert.equal(old.headers["content-encoding"], undefined, "one that takes no gzip gets it as it is");
});

test("another site, or a caller that does not say who asks, gets it as it is", async () => {
  for (const site of ["cross-site", "same-site", "none", undefined]) {
    const r = await ask("/api/start", site ? { ...BROWSER, "sec-fetch-site": site } : BROWSER);
    assert.equal(r.headers["content-encoding"], undefined, site);
    assert.deepEqual(JSON.parse(r.body.toString()).docs, DOCS, site);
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

const lengthOf = async (value: object) => (await forOwnPage(OWN, value))?.length ?? 0;

test("the length goes in steps: neither a reload nor a word more or less shows in it", async () => {
  const of = (said: string) => ({ docs: { ...DOCS, note: said } });
  const one = await lengthOf(of("a guess (invented)"));
  assert.equal(one % STEP, 0);
  assert.equal(await lengthOf(of("a guess (invented)")), one);
  assert.equal(await lengthOf(of("another guess, longer by some words (invented)")), one);
});

test("a document may have any name and hold anything: the answer reads the same", async () => {
  for (const odd of [null, "a text", [1, 2], 7, { docs: null, x: undefined }]) {
    const value = { docs: { ...DOCS, docs: odd, 'a "name"': odd }, docs2: odd, gone: undefined };
    const packed = await forOwnPage(OWN, value);
    assert.ok(packed);
    assert.equal(zlib.gunzipSync(packed).toString().trimEnd(), JSON.stringify(value));
  }
});

test("a text of one document that stands in another too is no shorter for it: each is compressed on its own", async () => {
  /* longer than a step, and short enough for gzip to look back over it (32 kB) */
  const text = () => randomBytes(STEP + 4000).toString("base64"),
    [secret, guess] = [text(), text()];
  const wrong = await lengthOf({ me: "x", docs: { kept: secret, typed: guess } });
  assert.equal(await lengthOf({ me: "x", docs: { kept: secret, typed: secret } }), wrong);
  assert.equal(await lengthOf({ me: secret, docs: { typed: secret } }), wrong, "nor what stands beside the documents");
  /* in one document it does show: what the parts keep apart */
  assert.ok((await lengthOf({ me: "x", docs: { both: [secret, secret] } })) < wrong);
});

test("the two start answers repeat nothing of their request, so they may go out compressed", async () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const app = await createAppRouter({ db, roots: [path.join(here, "routes/v3"), path.join(here, "routes/settings")] });
  const real = http.createServer((q, s) => void app.handle(q, s, new URL(q.url ?? "/", "http://x")));
  await new Promise<void>(ok => real.listen(0, "127.0.0.1", () => ok()));
  const mark = "zz9-guess-of-another-site";
  try {
    for (const address of ["/api/v3/boot", "/api/v3/state"])
      for (const query of [
        `skip=${mark}`,
        `with=${mark}`,
        `with=app&skip=${mark}`,
        "scope=zz9-guess",
        `${mark}=${mark}`
      ]) {
        const r = await fetch(`http://127.0.0.1:${portOf(real)}${address}?${query}`, {
          headers: { "x-vibe-auth-via": "session", "x-vibe-user-id": "u-invented", referer: `http://x/${mark}` }
        });
        assert.doesNotMatch(await r.text(), /zz9/, `${address}?${query}`);
      }
  } finally {
    real.closeAllConnections();
    real.close();
  }
});
