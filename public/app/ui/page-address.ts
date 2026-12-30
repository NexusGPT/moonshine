/* What the address says of the open page: the need, the conversation or the sequence on it, and its tab. */
import type { App } from "../../../src/screen-types.ts";

/** Writes in the address what the open page shows, so that a reload, a bookmark or a link sent to a colleague opens the same. */
export function keepInAddress(name: string, value: string | null) {
  const u = new URL(location.href);
  if (u.searchParams.get(name) === value) return;
  if (value == null) u.searchParams.delete(name);
  else u.searchParams.set(name, value);
  history.replaceState(history.state, "", u);
}

/** Reads what the address names, once each time the page was opened (a link, Back, a reload): what the person opened since stays. */
export function namedIn(name: string) {
  let read: URLSearchParams | undefined;
  return (K: Pick<App, "S">) => {
    if (read === K.S.arg) return null;
    read = K.S.arg;
    return read.get(name);
  };
}
