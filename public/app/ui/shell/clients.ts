/* The person's clients and what waits on their needs, for the search box. Both come from what the app already holds: X.needs
   (each with its client), and X.clients for a client with no need yet. */

import { NO_CLIENT } from "../../../../src/at-client.ts";
import type { App, Need } from "../../../../src/screen-types.ts";
import { APP } from "../../_kit/app.ts";
import { repliesByNeed } from "../replies-waiting.ts";
import { O01NEED } from "../screen-need.ts";
import { data } from "../search/state.ts";
import { shared } from "../shared.ts";

/** A need as the search box lists it: its people to review, its replies waiting, whether it closes within 3 days, what waits in all. */
export type SbNeed = { n: Need; key: string; rv: number; rp: number; so: boolean; w: number; dot: string };
/** A client with its needs. */
export type SbClient = { name: string; needs: SbNeed[]; w: number };

const clientOf = (n: Need) => String(n.client || "").trim() || NO_CLIENT;
const closing = (day: string) => {
  const d = O01NEED.days(day);
  return d != null && d >= 0 && d <= 3;
};

/** The clients: most recent need first (a need made later stands later in X.needs), by name in the sample. */
export function clients(K: App): SbClient[] {
  const X = data(K),
    replies = repliesByNeed(K),
    by = new Map<string, Need[]>(),
    last = new Map<string, number>();
  (X.needs || []).forEach((n, i) => {
    if (!X.needOpen(n)) return;
    const c = clientOf(n);
    last.set(c, i);
    by.set(c, [...(by.get(c) ?? []), n]);
  });
  for (const c of Array.isArray(X.clients) ? X.clients : []) if (c && !by.has(c)) by.set(c, []);
  return [...by]
    .sort(([a], [b]) => (X.real ? (last.get(b) ?? -1) - (last.get(a) ?? -1) : 0) || a.localeCompare(b))
    .map(([name, list]) => {
      const needs = list.map(n => {
        const rv = O01NEED.review(n),
          rp = replies[n.i] || 0,
          so = closing(n.closes),
          live = !/^(paused|filled|archived)/.test(String(n.state || ""));
        return {
          n,
          key: O01NEED.navigationKey(n),
          rv,
          rp,
          so,
          w: rv + rp || (so ? 1 : 0),
          dot: rv + rp ? "b" : so ? "w" : live ? "g" : "q"
        };
      });
      return { name, needs, w: needs.reduce((sum, x) => sum + x.w, 0) };
    });
}

/* ---- where a line goes ---- */
/** New need, with this client picked */
export function newNeed(client?: string) {
  shared.O01NNPICK = client === NO_CLIENT ? { pool: true } : client ? { client } : null;
  APP.go("o01-newneed");
}
export const openClient = (name: string) => APP.go("o01-client", `client=${encodeURIComponent(name)}`);
