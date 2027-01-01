/* The search of the Inbox: words that look everywhere, and the same words offered as filters that stand as tags. */
import { useEffect, useRef, useState } from "react";
import type { App } from "../../../../src/screen-types.ts";
import { useBack } from "../../_kit/react/back.ts";
import { Button, Hit } from "../../_kit/react/button.tsx";
import { Html, Icon } from "../../_kit/react/kit.tsx";
import { INBOX } from "../screen-inbox.ts";
import { FACETS, type Facet, facetOf, type Offer } from "./filters.ts";
import "../say/index.ts";

const tagSaid = (f: Facet, v: string[]) => (v.length > 1 ? `${v.length} ${facetOf(f).label.toLowerCase()}s` : v[0]);

function Line({ K, o, at, open, pick }: { K: App; o: Offer; at: boolean; open: Facet | null; pick: () => void }) {
  return (
    <Hit
      label={o.kind === "person" ? o.name : `${facetOf(o.f).label} ${o.v}, ${o.n}`}
      role="option"
      aria-selected={at}
      className={`ms-mi ib-of ${at ? "at" : ""}`}
      data-ib-offer={o.kind === "person" ? "person" : o.f}
      onClick={pick}
    >
      {o.kind === "person" ? <Html html={K.av(K.P[o.t.p], 24)} /> : <Icon name={facetOf(o.f).icon} />}
      <span className="ms-mt">
        {o.kind === "person" ? (
          o.name
        ) : (
          <span>
            {open ? null : <em data-say={`inbox:f-${o.f}`}>{facetOf(o.f).label} </em>}
            {o.v}
          </span>
        )}
      </span>
      {o.kind === "value" ? <small>{o.n}</small> : null}
    </Hit>
  );
}

export function Search({ K }: { K: App }) {
  const { Q } = INBOX,
    [shown, setShown] = useState(false),
    [facet, setFacet] = useState<Facet | null>(null),
    [at, setAt] = useState(0),
    box = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null),
    list = shown ? INBOX.searched(K, facet) : [],
    menu = shown && !facet && !Q.q.trim();
  const close = () => {
    setShown(false);
    setFacet(null);
  };
  useEffect(() => {
    if (!shown) return;
    const out = (e: Event) => {
      if (e.target instanceof Node && !box.current?.contains(e.target)) close();
    };
    addEventListener("pointerdown", out, true);
    return () => removeEventListener("pointerdown", out, true);
  });
  const pick = (o: Offer) => {
    close();
    if (o.kind === "value") INBOX.take(K, o.f, o.v);
    else {
      INBOX.narrow(K, { q: "" });
      INBOX.go(K, o.t.id);
      INBOX.set(K, { turn: INBOX.closed(o.t) ? "done" : INBOX.turnOf(o.t), ch: "all" });
    }
    input.current?.focus();
  };
  const openFacet = (f: Facet | null) => {
    setFacet(f);
    setAt(0);
    setShown(true);
    INBOX.set(K, { q: "" });
    input.current?.focus();
  };
  const opened = shown && (menu || !!facet || list.length > 0 || !!Q.q.trim());
  /* on a narrow window the list of filters lies over the page: Back closes it */
  useBack(close, !!opened && matchMedia("(max-width: 1023px)").matches);
  return (
    <div className="ib-s" ref={box}>
      <div className="ib-box">
        <Icon name="search" />
        <span className="ib-m">
          {Q.tags.map(x => (
            <span key={x.f} className="ib-t">
              <Hit label={`Change ${facetOf(x.f).label}`} onClick={() => openFacet(x.f)}>
                <Icon name={facetOf(x.f).icon} size={13} />
                <b>{tagSaid(x.f, x.v)}</b>
              </Hit>
              <Hit label={`Remove ${facetOf(x.f).label}`} className="ib-tx" onClick={() => INBOX.untag(K, x.f)}>
                <Icon name="x" size={12} />
              </Hit>
            </span>
          ))}
          <input
            ref={input}
            value={Q.q}
            placeholder={Q.tags.length ? "Add" : "Search or filter"}
            aria-label="Search and filter the inbox"
            autoComplete="off"
            role="combobox"
            aria-expanded={opened}
            data-s-find=""
            onFocus={() => setShown(true)}
            onClick={() => setShown(true)}
            onChange={e => {
              setShown(true);
              setAt(0);
              INBOX.narrow(K, { q: e.target.value });
            }}
            onKeyDown={e => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                if (!shown) return setShown(true);
                const n = list.length || 1;
                setAt((at + (e.key === "ArrowDown" ? 1 : -1) + n) % n);
              } else if (e.key === "Enter" && list[at]) {
                e.preventDefault();
                pick(list[at]);
              } else if (e.key === "Escape") {
                e.preventDefault();
                if (shown) close();
                else e.currentTarget.blur();
              } else if (e.key === "Backspace" && !Q.q && Q.tags.length) INBOX.untag(K, Q.tags[Q.tags.length - 1].f);
              else if (e.key === "Tab") close();
              e.stopPropagation();
            }}
          />
        </span>
        {Q.tags.length || Q.q ? (
          <Button kind="icon" small icon="x" label="Clear" data-s-clear="" onClick={() => INBOX.clear(K)} />
        ) : null}
        <Button
          kind="icon"
          small
          icon="sliders-horizontal"
          label="Filters"
          aria-expanded={menu}
          data-ib-filter="all"
          onClick={() => (menu ? close() : openFacet(null))}
        />
      </div>
      {opened ? (
        <div className="ib-d" role="listbox" aria-label="Filters">
          {facet ? (
            <header>
              <Button kind="icon" small icon="chevron-left" label="All filters" onClick={() => openFacet(null)} />
              <b data-say={`inbox:f-${facet}`}>{facetOf(facet).label}</b>
            </header>
          ) : null}
          {menu
            ? FACETS.map(f => (
                <Hit
                  key={f.id}
                  label={f.label}
                  role="option"
                  aria-selected="false"
                  className="ms-mi ib-of"
                  data-ib-filter={f.id}
                  onClick={() => openFacet(f.id)}
                >
                  <Icon name={f.icon} />
                  <span className="ms-mt">{f.label}</span>
                  <Icon name="chevron-right" size={12} />
                </Hit>
              ))
            : list.map((o, i) => (
                <Line
                  key={o.kind === "person" ? o.t.id : `${o.f}-${o.v}`}
                  K={K}
                  o={o}
                  at={i === at}
                  open={facet}
                  pick={() => pick(o)}
                />
              ))}
          {!menu && !list.length ? <p>Nothing found</p> : null}
        </div>
      ) : null}
    </div>
  );
}
