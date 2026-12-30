/* flush() settles with { ok } after a write, a 401, or a 403. Same vm harness as store-outbox.test.ts. Invented people only.
   Run: node --test public/app/ui/store-flush.test.ts */
import { test } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { scriptOf } from "../../../scripts/lib/module-as-script.ts";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = scriptOf(process.env.STORE_FILE || path.join(HERE, "store.ts"));
const KEY = "ui.invented";
const ADA = { userId: "u-invented-ada", email: "ada.lovelace@example.test" };

function storage() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k),
    key: i => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    }
  };
}

type Doc = { items: { id: string; name: string }[] };
type FlushFail = { ok: false; reason: string; line: string };
type FlushResult = { ok: true } | FlushFail;
type Store = {
  get(k: string, d: Partial<Doc>): Doc;
  save(k: string): void;
  flush(): Promise<FlushResult>;
  refused(): string;
};
type Ctx = { [k: string]: unknown; AppStore?: Store };
type Row = { value: { d: Doc }; at: string };
type Put = { key: string; body: { base?: string | null; value: { d: Doc } } };

type Server = {
  rows: Record<string, Row>;
  tick: number;
  puts: Put[];
  refuse: Record<string, number>;
  set(key: string, value: unknown): void;
  apply(key: string, b: Put["body"]): [number, object];
};

function server() {
  const S: Server = {
    rows: {},
    tick: 0,
    puts: [],
    refuse: {},
    set(key, value) {
      S.rows[key] = { value: JSON.parse(JSON.stringify(value)), at: `t${++S.tick}` };
    },
    apply(key, b) {
      if (S.refuse[key])
        return [S.refuse[key], { error: { code: "refused", message: "Only a team lead changes this" } }];
      const cur = S.rows[key];
      if ("base" in b && (cur ? cur.at : null) !== b.base)
        return [409, { error: { code: "conflict" }, current: cur || { value: null, at: null } }];
      S.set(key, b.value);
      return [200, { ok: true, key, at: S.rows[key].at }];
    }
  };
  return S;
}

const answer = ([status, body]: [number, object]) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => JSON.parse(JSON.stringify(body))
});

function page(S: Server, ls: ReturnType<typeof storage>) {
  const delays: number[] = [];
  const ctx: Ctx = {
    console,
    URLSearchParams,
    JSON,
    Math,
    Promise,
    localStorage: ls,
    Date,
    location: { search: "", reload() {}, replace() {} },
    document: { body: null, addEventListener() {}, getElementById: () => null, querySelector: () => null },
    setTimeout: (f: () => void, ms: number) => {
      if (ms === 0) return setImmediate(f);
      delays.push(ms);
      return 0;
    },
    clearTimeout() {},
    addEventListener() {},
    XMLHttpRequest: class {
      url = "";
      status = 0;
      responseText = "";
      open(_m: string, url: string) {
        this.url = url;
      }
      send() {
        if (!/\/api\/v3\/boot/.test(this.url)) {
          this.status = 404;
          return;
        }
        const docs: Record<string, unknown> = {},
          at: Record<string, string> = {};
        for (const [k, r] of Object.entries(S.rows)) {
          docs[k] = JSON.parse(JSON.stringify(r.value));
          at[k] = r.at;
        }
        this.status = 200;
        this.responseText = JSON.stringify({ status: 200, docs, at, me: ADA });
      }
    },
    fetch: (url: string, o: { body: string }) => {
      const key = decodeURIComponent(String(url).split("/state/")[1].split("?")[0]),
        b = JSON.parse(o.body);
      S.puts.push({ key, body: b });
      return Promise.resolve(answer(S.apply(key, b)));
    }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(SRC, ctx);
  const A = ctx.AppStore;
  assert.ok(A);
  return { A, delays };
}

async function raced(p: Promise<FlushResult>, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const pending = Symbol("pending");
  const winner = await Promise.race([
    p.then(v => ({ settled: true as const, v })),
    new Promise<{ settled: false; v: typeof pending }>(res => {
      timer = setTimeout(() => res({ settled: false, v: pending }), ms);
    })
  ]);
  clearTimeout(timer);
  return winner;
}

const plain = (v: unknown) => JSON.parse(JSON.stringify(v));

test("flush after 401 settles signed-out within 800 ms, one PUT, no 5 s retry", async () => {
  const S = server(),
    p = page(S, storage());
  S.refuse[KEY] = 401;
  p.A.get(KEY, { items: [] });
  p.A.save(KEY);
  const out = await raced(p.A.flush(), 800);
  assert.equal(out.settled, true, "flush stayed pending after 401");
  assert.deepEqual(plain(out.settled ? out.v : null), {
    ok: false,
    reason: "signed-out",
    line: "You are signed out, so your last change is not saved. Sign in to save it."
  });
  assert.deepEqual([S.puts.length, p.delays.includes(5000)], [1, false]);
});

test("flush after 403 settles refused, and refused() matches /Not saved/", async () => {
  const S = server(),
    p = page(S, storage());
  S.refuse[KEY] = 403;
  p.A.get(KEY, { items: [] });
  p.A.save(KEY);
  const r = await p.A.flush();
  assert.deepEqual(plain(r), { ok: false, reason: "refused", line: p.A.refused() });
  assert.match(p.A.refused(), /Not saved/);
});

test("flush after 200 settles { ok: true }", async () => {
  const S = server(),
    p = page(S, storage());
  p.A.get(KEY, { items: [] });
  p.A.save(KEY);
  const r = await p.A.flush();
  assert.deepEqual(plain(r), { ok: true });
});
