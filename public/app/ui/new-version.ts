/* A page left open while a new version of the app went online asks for files that are gone. When a screen's code is not found, the page
   fetches the new version by itself, at the address the person asked for. Once a minute at most, and only when the server answers. */
import { AppStore } from "./store.ts";
import { flushed } from "./store-flush.ts";

const KEY = "moonshine:new-version";
const MINUTE = 60_000;

export type Failed = "reloads" | "stays";

/** what to do about a screen whose code did not arrive: fetch the page again, or say so (no connection, or it was fetched a moment ago) */
export async function newVersion(
  at = Date.now(),
  box: Pick<Storage, "getItem" | "setItem"> = sessionStorage,
  answers = () =>
    fetch(location.href, { method: "HEAD", cache: "no-store" }).then(
      r => r.ok,
      () => false
    ),
  again = () => location.reload()
): Promise<Failed> {
  if (at - Number(box.getItem(KEY) ?? 0) < MINUTE || !(await answers())) return "stays";
  box.setItem(KEY, String(at));
  if (AppStore) await flushed(AppStore);
  again();
  return "reloads";
}
