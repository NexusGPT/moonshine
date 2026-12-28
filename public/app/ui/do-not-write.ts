/* Who asked not to be written to again, as the server keeps it (server/app/usecases/outreach/do-not-write.ts): who said it, when and in
   which words, then who lifted it and why. canContact (data.ts) goes by it, so every screen that offers a message, a step or a
   sequence leaves the person out. */
import type { Refusal } from "../../../server/app/usecases/outreach/do-not-write.ts";
import { AppStore } from "./store.ts";

export type { Refusal };
export type Linked = { id?: unknown; linkedin?: string | null } | null | undefined;
const KEY = "x.refusals";
const kept = () => AppStore.get(KEY, (): { [key: string]: Refusal } => ({}), 1);

/** The handle of a LinkedIn address, by the server's rule (server/app/found/identity.ts handleOfValue; do-not-write.test.ts holds the two together). */
export function handleAt(address: string | null | undefined) {
  const h = /linkedin\.com\/in\/([^/?#\s]+)/i.exec(address ?? "")?.[1];
  if (!h) return null;
  try {
    return decodeURIComponent(h).toLowerCase();
  } catch {
    return h.toLowerCase();
  }
}
/** What a person's record may be kept under, as the server keeps it (keyOf): their LinkedIn handle, and their id in the app. */
export const keysOf = (p: Linked) => [handleAt(p?.linkedin) ?? [], p?.id == null ? [] : `app:${p.id}`].flat();
/** the key of the record that holds, else of the one that was lifted, else of the one to write; null for nobody */
const keyOf = (p: Linked) => {
  const all = kept(),
    keys = keysOf(p),
    said = keys.filter(k => Object.hasOwn(all, k));
  return said.find(k => !all[k].lifted) ?? said[0] ?? keys[0] ?? null;
};
/** a person as the action stop-person names them: the address of their LinkedIn profile, else their id in the app */
export const namedBy = (key: string) =>
  key.startsWith("app:") ? key : `https://www.linkedin.com/in/${encodeURIComponent(key)}`;
export const personOf = (p: Linked) => {
  const key = keyOf(p);
  return key && namedBy(key);
};
/** what is kept of a person, lifted or not */
export function refusalOf(p: Linked): Refusal | null {
  const all = kept(),
    key = keyOf(p);
  return key && Object.hasOwn(all, key) ? all[key] : null;
}
/** they asked, and nobody lifted it */
export const refusedNow = (p: Linked) => {
  const r = refusalOf(p);
  return !!r && !r.lifted;
};
/** everybody who ever asked, the newest first */
export const refusals = () =>
  Object.entries(kept())
    .map(([key, r]) => ({ key, r }))
    .sort((a, b) => b.r.at.localeCompare(a.r.at));

/** "28 December 2026" */
const day = (iso: string) => {
  const t = new Date(iso);
  return Number.isNaN(+t) ? "" : t.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
};
/** where their words come from: their own reply, or a teammate who noted them */
export const sourceOf = (r: Refusal) =>
  `${r.by ? `Noted by ${r.by}` : r.words ? "Their reply" : "Marked in the Inbox"}, ${day(r.at)}`;
export const liftOf = (r: Refusal) => (r.lifted ? `Lifted by ${r.lifted.by}, ${day(r.lifted.at)}` : "");

/** reads again who asked: a reply that landed while the page was open. A failed read keeps what the page holds */
export async function readRefusals() {
  try {
    if (AppStore.off) return;
    const r = await fetch(`/api/v3/state/${KEY}`),
      j: { value?: { d?: { [key: string]: Refusal } } } | null = r.ok ? await r.json() : null;
    Object.assign(kept(), j?.value?.d);
  } catch (e) {
    console.info(`[app] who asked not to be written to: ${(e instanceof Error && e.message) || e}`);
  }
}

/** Notes that a person asked it (stop), or lifts it: "" when it is saved, "kept" when it is lifted here and the messaging service still
    does not write to them, else what went wrong in words */
export async function stopPerson(
  who: { person: string; name: string | null },
  stop: boolean,
  why: string
): Promise<{ kept: boolean } | { refused: string }> {
  try {
    const r = await fetch("/api/actions/stop-person", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ person: who.person, name: who.name, stop, why })
      }),
      j: { ok?: boolean; error?: { message?: string }; changes?: [{ id: string; after: Refusal }, object?] } | null =
        await r.json().catch(() => null);
    if (!r.ok || !j?.ok || !j.changes)
      return { refused: j?.error?.message || "Not saved: the server could not answer. Try again." };
    const [{ id, after }, service] = j.changes;
    kept()[id] = after;
    return { kept: !!service };
  } catch {
    return { refused: "Not saved: the server could not be reached. Try again." };
  }
}
