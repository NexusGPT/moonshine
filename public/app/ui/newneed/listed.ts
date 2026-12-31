/* The clients to pick from and the open requests of the CRM, as New need lists them. */

import { NO_CLIENT } from "../../../../src/at-client.ts";
import type { Needs } from "../../../../src/screen-types.ts";
import { fold } from "../fold.ts";
import { plural } from "../words.ts";
import { crmClients, requests } from "./copy.ts";
import { clients, S } from "./state.ts";
import type { Request } from "./types.ts";

export type ClientRow = { name: string; said: string };
/** the clients that hold the typed words: those a need was made for, then the others of the CRM. A need for the pool has none: that choice
    has a card of its own */
export function clientRows(X: Needs): ClientRow[] {
  const q = fold(S.q.trim()),
    ours = clients(X).filter(
      c => c.name && c.name !== NO_CLIENT && [c.name, ...c.teams].some(t => fold(t).includes(q))
    ),
    needs = (c: (typeof ours)[number]) => plural(c.needs.length, "need");
  if (!X.real)
    return ours.map(c => ({ name: c.name, said: `${needs(c)} · ${plural(c.teams.filter(Boolean).length, "team")}` }));
  const inCrm = new Set(crmClients.list.map(c => fold(c.name)));
  return [
    ...ours.filter(c => !inCrm.has(fold(c.name))).map(c => ({ name: c.name, said: needs(c) })),
    ...crmClients.list
  ];
}

export type Listed = Request & { at: number };
const myId = (X: Needs) => String(X.teamMe?.()?.id ?? "nobody known yet");
/** the requests that are no need yet, the picked one among them */
export function listed(X: Needs): Listed[] {
  if (!X.real)
    return X.crm.flatMap((r, at) =>
      r.on ? [] : [{ id: null, t: r.t, c: r.c, d: r.d, place: null, team: "", noText: false, at }]
    );
  const held = new Set(X.needs.map(n => n.boId).filter(Boolean)),
    list = requests.list
      .map((r, at) => ({ ...r, at }))
      .filter(r => !held.has(r.id) && (!requests.mine || r.manager === myId(X)));
  return S.reqObj && !requests.q && !list.some(r => r.id === S.reqObj?.id) ? [{ ...S.reqObj, at: -1 }, ...list] : list;
}
/** how many there are, less those that are needs already */
export const waiting = (X: Needs) =>
  X.real && !requests.mine
    ? Math.max(0, requests.total - (requests.list.length - listed(X).filter(r => r.at >= 0).length))
    : listed(X).length;
