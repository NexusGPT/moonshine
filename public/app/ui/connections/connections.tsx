/* The Connections and Account tabs of Settings. Connections: the five jobs the app needs and who does each one now, then every
   service as a card (the one in use with its state, the others a press away), and what the hourly checks found.
   screen-connections.ts holds the state and run.ts what the buttons do. */

import { Button } from "@astryxdesign/core/Button";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { useEffect, useRef, useState } from "react";
import type { ScreenView } from "../../../../src/screen-types.ts";
import { Hit } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { Head } from "../../_kit/react/page.tsx";
import { type Card, CONN } from "../screen-connections.ts";
import { Account } from "../settings/account.tsx";
import { APPBRAND } from "../words.ts";
import { aboutService, described } from "./about.ts";
import { Settings } from "../settings/shell.tsx";
import { Failed, Line, Mark, Offer, Service, Stand, standIn } from "./card.tsx";
import { History } from "./history.tsx";
import { nextStep, readAgain, testAll } from "./run.ts";
import { Sending } from "./sending.tsx";

const { N, ME, OFFLINE, keyOf } = CONN;

/** the groups of the services, in the order a person sets them up; the other kinds are parts that come with the app */
const GROUPS: [kind: string, title: string, chip: string, job: string][] = [
  ["crm", "CRM", "CRM", "Clients"],
  ["people-search", "People search", "People search", "People"],
  ["messaging", "Messages", "Messages", "Messages"],
  ["email", "Email", "Email", "Email"],
  ["ai-steps", "AI", "AI", "AI"]
];

/** one service of a kind: the connector in use (`c` alone), or another one that can take its place */
type Item = { c: Card; name: string; label: string; logo?: Card["logo"]; own: boolean };

/** the services of a part that a person knows: the one in use unless it is a stand-in, and those that can take its place */
function servicesOf(c: Card): Item[] {
  const out: Item[] = [];
  if (!standIn(c)) out.push({ c, name: c.name, label: `${c.label ?? c.name}`, own: true });
  const others = OFFLINE
    ? described()
        .filter(x => x.kind === c.kind && !x.about.placeholder)
        .map(x => ({ name: x.name, label: x.about.label, logo: x.about.logo }))
    : (CONN.choices().of(c.kind)?.options ?? []).filter(
        o => o.loads && !o.idle && (!o.example || o.keyed || aboutService(c.kind, o.name))
      );
  for (const o of others)
    if (o.name !== c.name && !aboutService(c.kind, o.name)?.placeholder)
      out.push({ c, name: o.name, label: o.label, logo: o.logo, own: false });
  const rank = (x: Item) => aboutService(c.kind, x.name)?.rank ?? 99;
  return out.sort((a, b) => rank(a) - rank(b));
}

const wordsOf = ({ c, name, label }: Item, title: string) => {
  const about = aboutService(c.kind, name);
  return `${label} ${title} ${about?.brings ?? CONN.rowOf(c).does} ${about?.need ?? ""}`.toLowerCase();
};

/** a service the agency uses: connected for real, or broken */
const uses = (c: Card) => !standIn(c) && !CONN.isSample(c) && /^(connected|failed|stopped)$/.test(c.state);

/** who does each of the five jobs now; a press goes to that group */
function Jobs({ go }: { go: (kind: string) => void }) {
  return (
    <div className="st-jobs">
      {GROUPS.map(([kind, , , job]) => {
        const c = CONN.cards().find(x => x.kind === kind);
        if (!c) return null;
        const r = CONN.rowOf(c),
          used = uses(c),
          bad = c.state === "failed" || c.state === "stopped",
          demo = OFFLINE ? aboutService(c.kind, c.name)?.demo : undefined,
          said = !used
            ? `Choose ${kind === "crm" ? "a CRM" : "one"}`
            : bad
              ? r.state
              : demo
                ? (demo.at(-1) ?? "Connected")
                : c.testedAt
                  ? `Tested ${CONN.when(c.testedAt)}`
                  : "Connected";
        return (
          <Hit key={kind} label={`${job}: ${used ? r.by : said}`} className="st-job" onClick={() => go(kind)}>
            <Mark logo={used ? (c.logo ?? aboutService(c.kind, c.name)?.logo) : undefined} icon={r.icon} size={16} />
            <span>
              <b>{used ? `${job}: ${r.by}` : job}</b>
              <small className={bad ? "w" : ""}>{said}</small>
            </span>
          </Hit>
        );
      })}
    </div>
  );
}

function Connections() {
  const [filter, setFilter] = useState("all"),
    [find, setFind] = useState(""),
    cards = CONN.cards(),
    q = find.trim().toLowerCase(),
    groups = GROUPS.map(([kind, title, chip]) => {
      const c = cards.find(x => x.kind === kind),
        all = c ? servicesOf(c) : [];
      return {
        kind,
        title,
        chip,
        c,
        all,
        shown: all.filter(
          x =>
            (filter === "all" || (filter === "on" ? x.own && uses(x.c) : kind === filter)) &&
            (!q || wordsOf(x, title).includes(q))
        )
      };
    }),
    parts = cards.filter(
      c =>
        !GROUPS.some(g => g[0] === c.kind) &&
        filter === "all" &&
        (!q || `${CONN.rowOf(c).name} ${CONN.rowOf(c).does}`.toLowerCase().includes(q))
    ),
    on = groups.reduce((n, g) => n + g.all.filter(x => x.own && uses(x.c)).length, 0),
    last = cards.reduce((a, c) => (c.testedAt && c.testedAt > a ? c.testedAt : a), ""),
    /* the first thing to connect is the next step; none is while a service is broken */
    broken = CONN.groups().attention.length > 0,
    next = cards.find(c => !standIn(c) && CONN.rowOf(c).main),
    empty = !parts.length && groups.every(g => !g.shown.length);
  const chips: [string, string, number?][] = [
    ["all", "All", groups.reduce((n, g) => n + g.all.length, 0)],
    ["on", "Connected", on],
    ...groups.map((g): [string, string] => [g.kind, g.chip])
  ];
  const go = (kind: string) => {
    setFilter("all");
    setFind("");
    document.querySelector(`[data-cx-group="${kind}"]`)?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  return (
    <>
      <Head className="st-h" title="Connections" said={last ? `Last test ${CONN.when(last)}` : null}>
        {N.sending ? <Sending /> : null}
        {N.cards ? (
          <Button
            size="sm"
            variant="secondary"
            label={N.all ? `Testing ${N.all.done} of ${N.all.of}` : "Test all"}
            icon={<Icon name="refresh-cw" />}
            isDisabled={!!N.all}
            onClick={() => APPK && testAll(APPK)}
            data-cx-all=""
          />
        ) : null}
      </Head>
      {N.err ? <Failed title={N.err} again={CONN.load} /> : null}
      {!N.cards ? (
        <Skeleton height={320} />
      ) : (
        <>
          <Jobs go={go} />
          <div className="st-tools">
            <fieldset className="st-seg" aria-label="Services shown">
              {chips.map(([id, label, n]) => (
                <Hit
                  key={id}
                  label={n == null ? label : `${label} ${n}`}
                  className={filter === id ? "on" : ""}
                  aria-pressed={filter === id}
                  data-cx-filter={id}
                  onClick={() => setFilter(id)}
                >
                  {label}
                  {n == null ? null : <em>{n}</em>}
                </Hit>
              ))}
            </fieldset>
            <label className="st-find">
              <Icon name="search" />
              <input
                type="search"
                aria-label="Find a service"
                placeholder="Find a service"
                value={find}
                onChange={e => setFind(e.target.value)}
              />
            </label>
          </div>
          {groups.map(g => {
            const stand = g.c && standIn(g.c) && (filter === "all" || filter === g.kind) && !q;
            return g.shown.length || stand ? (
              <section key={g.kind} className="st-gr" data-cx-group={g.kind} aria-label={g.title}>
                <header>
                  <h2>{g.title}</h2>
                  {stand && g.c ? <Stand c={g.c} /> : null}
                </header>
                <div className="st-grid">
                  {g.shown.map(x =>
                    x.own ? (
                      <Service key={keyOf(x.c)} c={x.c} quiet={broken || x.c !== next} />
                    ) : (
                      <Offer key={`${g.kind}/${x.name}`} c={x.c} name={x.name} label={x.label} logo={x.logo} />
                    )
                  )}
                </div>
              </section>
            ) : null;
          })}
          {parts.length ? (
            <section className="st-gr st-parts" aria-label="Part of the app">
              <header>
                <h2>Part of {APPBRAND.name}</h2>
              </header>
              {parts.map(c => (
                <Line key={keyOf(c)} c={c} />
              ))}
            </section>
          ) : null}
          {empty ? (
            <div className="st-none">
              <b>No service matches</b>
              <Button
                size="sm"
                variant="secondary"
                label="Clear the search"
                onClick={() => {
                  setFind("");
                  setFilter("all");
                }}
              />
            </div>
          ) : null}
          <History />
        </>
      )}
    </>
  );
}

let APPK: Parameters<typeof testAll>[0] | null = null;

const View: ScreenView = ({ K, state }) => {
  APPK = K;
  const seen = useRef("");
  /* the address can name the tab */
  if (seen.current !== state) {
    seen.current = state;
    if (state === "account") N.tab = "account";
  }
  useEffect(() => {
    /* messaging connected just before a reload: the person's own sign-in is offered now */
    if (!OFFLINE) CONN.open().then(nextStep);
    else CONN.open();
  }, []);
  /* another service was connected: the page is read again once no window is open */
  useEffect(() => void readAgain());
  /* the copy of the agency's CRM is followed while the page is open */
  useEffect(() => {
    if (!OFFLINE && N.cards?.some(CONN.hasCopy)) CONN.COPY.follow();
  });
  useEffect(() => {
    if (N.tab === "account" && !OFFLINE && !ME.d) CONN.loadMe();
  });
  return (
    <Settings K={K} tab={N.tab === "account" ? "account" : "connections"}>
      {N.tab === "account" ? <Account K={K} /> : <Connections />}
    </Settings>
  );
};

export default View;
