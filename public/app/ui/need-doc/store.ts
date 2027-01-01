/* The document of a need as it is kept: the job text, the notes and the files, one stored document under "needdoc.<need id>" that two tabs
   can share. Blocks of an older version (lists, recordings, files) stay as they are until a person changes the text. */
import type { FlushResult, Need } from "../../../../src/screen-types.ts";
import { O01X } from "../data.ts";
import { AppStore } from "../store.ts";
import { keyOf } from "./keys.ts";
import { seedDoc } from "./sample.ts";
import type { Doc, DocBlock } from "./types.ts";

/* The app's store is read at each use, never kept at load: this file can load before the store stands, and a kept "no store" would leave
   every note and file in memory only. `mem` is for a page without a store (the unit tests). */
const mem = new Map<string, Doc>();
/** told when a newer save of another tab replaced what this tab changed */
export const staleHeard = new Set<(id: unknown) => void>();

const needKey = (n: Partial<Need>) =>
  n
    ? n.id != null
      ? n.id
      : n.client != null || n.need != null
        ? `${n.client}|${n.need}`
        : n.i != null
          ? n.i
          : "x"
    : "x"; /* the same name as the page gives a need: its id, else client and title */

const hasDoc = (id: unknown) => AppStore?.has?.(keyOf(id)) || mem.has(keyOf(id));
export function documentId(need: Partial<Need>) {
  const key = needKey(need);
  if (!need?.uid || need.id != null) return key;
  const own = `uid:${need.uid}`;
  if (hasDoc(own)) return own;
  const list = O01X?.needs;
  if (!list?.some((n: Need) => n && n.uid !== need.uid && needKey(n) === key)) return key;
  // Preserve an existing shared document once. New documents use the individual uid.
  if (!hasDoc(key)) return own;
  const original = list.find((n: Need) => n && needKey(n) === key && !hasDoc(`uid:${n.uid}`));
  return original?.uid === need.uid ? key : own;
}

const TEXT: { [t: string]: number } = { p: 1, h1: 1, h2: 1, h3: 1, ul: 1, ol: 1, quote: 1, todo: 1 };
const KEPT: { [t: string]: number } = { job: 1, crit: 1, notes: 1 };
function repair(d: Doc) {
  if (!Array.isArray(d.blocks)) d.blocks = [];
  if (!Array.isArray(d.notes)) d.notes = [];
  if (!Array.isArray(d.files)) d.files = [];
  for (const t of ["job", "crit", "notes"])
    if (!d.blocks.some(b => b.t === t)) {
      const b: DocBlock = { id: t, t };
      if (t === "job") {
        b.x = "";
        d.blocks.unshift(b);
      } else d.blocks.push(b);
    }
  const seen = new Set<string>();
  d.blocks = d.blocks.filter(
    b =>
      b?.id &&
      !seen.has(b.id) &&
      seen.add(b.id) &&
      (KEPT[b.t] || TEXT[b.t] || b.t === "div" || b.t === "file" || b.t === "rec")
  );
  return d;
}

const sampleNow = () => !O01X?.real;
const needOf = (id: unknown, need?: Partial<Need> | null) =>
  need ||
  (typeof id === "string" && id.includes("|")
    ? { client: id.split("|")[0], need: id.split("|").slice(1).join("|") }
    : undefined);

/* Two tabs on one document (AppStore.rule, run when a save meets a newer one): a block changed by this tab AND by the newer save keeps
   the newer save's version; every other block merges as the store merges. The tabs that show the document are told. */
const hasBlocks = (x: unknown): x is Doc =>
  typeof x === "object" && x !== null && "blocks" in x && Array.isArray(x.blocks);
const ruled = new Set<string>();
function staleRule(id: unknown, key: string) {
  if (ruled.has(key) || typeof AppStore.rule !== "function") return;
  ruled.add(key);
  AppStore.rule(key, (base, mine, theirs) => {
    if (!hasBlocks(mine) || !hasBlocks(theirs)) return;
    const was = new Map((hasBlocks(base) ? base.blocks : []).map(b => [b?.id, JSON.stringify(b)])),
      T = new Map(theirs.blocks.map(b => [b?.id, b]));
    let lost = 0;
    mine.blocks.forEach((b, i) => {
      const t = b && T.get(b.id);
      if (!t) return;
      const ts = JSON.stringify(t);
      if (ts !== JSON.stringify(b) && ts !== was.get(b.id) && JSON.stringify(b) !== was.get(b.id)) {
        mine.blocks[i] = JSON.parse(ts);
        lost++;
      }
    });
    if (lost)
      return () => {
        for (const f of staleHeard) f(id);
      };
  });
}

export function docFor(id: unknown, need?: Partial<Need> | null): Doc {
  const key = keyOf(id),
    of = needOf(id, need),
    seed = () => seedDoc(sampleNow(), of);
  if (AppStore) {
    const d = AppStore.get(key, seed, 1);
    staleRule(id, key);
    return repair(d);
  }
  let d = mem.get(key);
  if (!d) {
    d = seed();
    mem.set(key, d);
  }
  return repair(d);
}

/** says at once that the document changed, so that a page that leaves in the same moment keeps it; persist() then sends it */
export function changed(id: unknown) {
  if (AppStore && !AppStore.off) AppStore.save(keyOf(id));
}

export function persist(id: unknown): Promise<FlushResult> {
  if (AppStore && !AppStore.off) {
    AppStore.save(keyOf(id));
    return AppStore.flush();
  }
  return Promise.resolve({ ok: true });
}
