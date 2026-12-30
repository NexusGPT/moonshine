/* The clients of an installation with no CRM: the ones its needs name. Every figure is counted from those needs, their people and the
   times that were stored; own.tsx draws them, as a table and as the page of one. */
import { APP } from "../../_kit/app.ts";
import type { App, Need } from "../../../../src/screen-types.ts";
import { agoDays, daysTo } from "../client/days.ts";
import { data, flat } from "../client/record.ts";
import { lastRunAt } from "../need-dates.ts";
import { notReady } from "../not-connected.ts";
import { messagesWith } from "../replies-waiting.ts";
import { O01NEED, O01NEEDCLOSE, O01NEEDPPL } from "../screen-need.ts";
import { O01SEQ } from "../screen-sequences.ts";
import { NO_CLIENT } from "../../../../src/at-client.ts";
import { tableModel, type Model } from "../table/model.ts";

type OwnNeed = { n: Need; i: number; people: number; last: string | null };
export type OwnClient = { name: string; needs: OwnNeed[]; people: number; last: string | null };

/** where a need stands, in plain words */
const kindOf = (n: Need) =>
  O01NEEDCLOSE.said(n) ? "closed" : n.state === "filled" || n.state === "paused" ? n.state : "open";
export const stateOf = ({ n }: OwnNeed) =>
  O01NEEDCLOSE.said(n)?.label ?? { filled: "Filled", paused: "Paused" }[n.state] ?? "Open";
export const openOf = (c: OwnClient) => c.needs.filter(x => kindOf(x.n) === "open");
/** "2 open, 1 paused, 1 closed" */
export const statesOf = (c: OwnClient) =>
  ["open", "paused", "filled", "closed"]
    .map(k => [c.needs.filter(x => kindOf(x.n) === k).length, k])
    .filter(([n]) => n)
    .map(([n, k]) => `${n} ${k}`)
    .join(", ");
/** "3 days ago"; "" when nothing with a day has happened */
export const agoOf = ({ last }: { last: string | null }) =>
  last ? agoDays(-(daysTo(new Date(last).toLocaleDateString("en-CA")) ?? 0)) : "";
const newest = (days: (string | null)[]) => days.reduce((a, b) => ((b ?? "") > (a ?? "") ? b : a), null);

/** the latest day stored for a need: a person added or moved, a message, a run of a search, its end */
function lastOn(K: App, n: Need, i: number) {
  const key = O01NEED.key(n),
    { people } = O01NEEDPPL.of(n),
    talks = people
      .flatMap(p => [...messagesWith(K, K.idx(p)), ...O01SEQ.wrote(p.id)])
      .filter(m => m.need === i && Number.isFinite(m.at))
      .map(m => new Date(m.at).toISOString());
  return lastRunAt(
    data(K).searches.filter(s => s?.need === i),
    [
      n.closed?.at,
      n.filledAt,
      ...(n.added ?? []).map(a => (typeof a === "object" ? a.at : null)),
      ...people.flatMap(p => Object.values(p.o01on?.[key] ?? {})),
      ...talks
    ]
  );
}

/** the clients the needs name, by the letters of their name whatever its capitals */
export function ownClients(K: App): OwnClient[] {
  const X = data(K),
    by = new Map<string, OwnNeed[]>();
  X.needs.forEach((n, i) => {
    const name = flat(n.client);
    if (!name || n.client === NO_CLIENT || X.isHidden(X.needs, i)) return;
    by.set(name, [...(by.get(name) ?? []), { n, i, people: O01NEED.count(n), last: lastOn(K, n, i) }]);
  });
  return [...by.values()].map(needs => ({
    name: needs[0].n.client.trim(),
    needs,
    people: new Set(needs.flatMap(x => O01NEEDPPL.of(x.n).people)).size,
    last: newest(needs.map(x => x.last))
  }));
}
/** a client no CRM holds, by its name; none while a CRM is connected, whose copy then knows them */
export const ownClient = (K: App, name: string) =>
  notReady("crm") ? ownClients(K).find(c => flat(c.name) === flat(name)) : undefined;

export const OWN: { rows: OwnClient[] } = { rows: [] };
let made: Model<OwnClient> | undefined;
export const ownTable = () =>
  (made ??= tableModel<OwnClient>({
    id: "clients-own",
    title: "Clients",
    file: "app-clients",
    noun: ["client", "clients"],
    findIn: "Find a client or a need",
    name: { l: "Name", g: "Client", w: 240, v: c => c.name, q: c => [c.name, ...c.needs.map(x => x.n.need)].join(" ") },
    cols: () => [
      { id: "open", g: "Work", l: "Its needs", w: 220, t: "num", grow: true, v: c => openOf(c).length },
      { id: "people", g: "Work", l: "People", w: 110, t: "num", v: c => c.people },
      {
        id: "last",
        g: "Work",
        l: "Last activity",
        w: 164,
        t: "num",
        dir: ["Most recent first", "Longest ago first"],
        v: c => c.last ?? ""
      }
    ],
    rows: () => OWN.rows,
    key: c => c.name,
    tie: (a, b) => a.name.localeCompare(b.name),
    views: [
      {
        id: "all",
        name: "All clients",
        ic: "building-2",
        st: { f: [], sort: [{ k: "last", d: -1 }], group: null, hide: [] }
      }
    ],
    open: name => APP.go("o01-client", `client=${encodeURIComponent(name)}`),
    redraw: () => APP.redraw()
  }));
