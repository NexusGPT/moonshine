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
import type { Option } from "../connector-pick.ts";
import { type Card, CONN } from "../screen-connections.ts";
import { Account } from "../settings/account.tsx";
import { aboutOf, KINDS, kindWord } from "../settings/catalog.ts";
import { Settings } from "../settings/shell.tsx";
import { builtIn, Failed, Mark, Offer, Service } from "./card.tsx";
import { History } from "./history.tsx";
import { nextStep, readAgain, testAll } from "./run.ts";
import { Sending } from "./sending.tsx";

const { N, ME, OFFLINE, keyOf } = CONN;

type Item = { c: Card; o?: Option };

/** Every card of the page: each connector of the settings, and the other services an administrator can put in its place. */
function items(): Item[] {
  const out: Item[] = [];
  for (const c of CONN.cards()) {
    out.push({ c });
    for (const o of CONN.choices().of(c.kind)?.options ?? [])
      if (o.name !== c.name && o.loads && !o.idle && (!o.example || o.keyed)) out.push({ c, o });
  }
  const at = (kind: string) => {
    const i = KINDS.findIndex(k => k[0] === kind);
    return i < 0 ? KINDS.length : i;
  };
  return out.sort((a, b) => at(a.c.kind) - at(b.c.kind));
}

const wordsOf = ({ c, o }: Item) => {
  const r = CONN.rowOf(c),
    about = aboutOf(`${c.kind}/${o?.name ?? c.name}`, r.does);
  return `${o ? o.label : `${r.by} ${r.name}`} ${kindWord(c.kind)} ${about.says} ${about.tags.join(" ")}`.toLowerCase();
};

/** a service the agency uses: connected for real, or broken */
const uses = ({ c, o }: Item) => !o && !builtIn(c) && !CONN.isSample(c) && /^(connected|failed|stopped)$/.test(c.state);

/** who does each of the five jobs now; a press shows the services of that job */
function Jobs({ filter, pick }: { filter: string; pick: (f: string) => void }) {
  return (
    <div className="st-jobs">
      {KINDS.map(([kind, , job]) => {
        const c = CONN.cards().find(x => x.kind === kind);
        if (!c) return null;
        const r = CONN.rowOf(c),
          used = uses({ c }),
          bad = c.state === "failed" || c.state === "stopped";
        return (
          <Hit
            key={kind}
            label={`${job}: ${used ? r.by || r.name : r.state}`}
            className={`st-job ${filter === kind ? "on" : ""}`}
            onClick={() => pick(filter === kind ? "all" : kind)}
          >
            <Mark logo={used ? c.logo : undefined} icon={r.icon} size={16} />
            <span>
              <b>{job}</b>
              <small className={bad ? "w" : ""}>{used && !bad ? r.by || r.name : r.state}</small>
            </span>
          </Hit>
        );
      })}
    </div>
  );
}

function Connections() {
  const [filter, setFilter] = useState("all"),
    [find, setFind] = useState("");
  const all = items(),
    on = all.filter(uses).length,
    q = find.trim().toLowerCase(),
    shown = all.filter(
      x => (filter === "all" || (filter === "on" ? uses(x) : x.c.kind === filter)) && (!q || wordsOf(x).includes(q))
    ),
    last = (N.cards || []).reduce((a, c) => (c.testedAt && c.testedAt > a ? c.testedAt : a), ""),
    /* the first thing to connect is the next step; none is while a service is broken */
    broken = CONN.groups().attention.length > 0,
    next = CONN.cards().find(c => CONN.rowOf(c).main);
  const chips: [string, string, number?][] = [
    ["all", "All", all.length],
    ["on", "Connected", on],
    ...KINDS.map(([kind, word]): [string, string] => [kind, word])
  ];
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
          <Jobs filter={filter} pick={setFilter} />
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
          <div className="st-grid">
            {shown.map(({ c, o }) =>
              o ? (
                <Offer key={`${c.kind}/${o.name}`} c={c} o={o} />
              ) : (
                <Service key={keyOf(c)} c={c} quiet={broken || c !== next} />
              )
            )}
            {shown.length ? null : (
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
            )}
          </div>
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
