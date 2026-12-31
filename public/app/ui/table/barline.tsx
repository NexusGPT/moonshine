/* The one line of a list page: the parts that stand in its head instead of over its lines. A filter people use most is a pill, the
   search is a button that opens into the field, and the view is one dropdown (views/tabs.tsx). */
import { type ReactNode, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button, Hit } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { Menu } from "../../_kit/react/popup.tsx";
import type { Model } from "./model.ts";
import { valuesOf } from "./rules.ts";
import "./barline.css";

/** a filter of one column, told as `all` while it is off and by its values while it is on */
export function FilterPill<R>({ T, col, all }: { T: Model<R>; col: string; all: string }) {
  const [by, setBy] = useState<HTMLElement | null>(null),
    c = T.cols().find(x => x.id === col),
    at = T.state.f.findIndex(f => f.c === col && f.op === "in"),
    chosen = at < 0 ? [] : [T.state.f[at].v].flat().map(String);
  /* a list read from the server has no pill on a column the server cannot filter */
  if (!c || (T.spec.remote && !T.filterable([c]).length)) return null;
  const rows = () => (T.spec.remote ? T.spec.remote.rows() : T.spec.rows()).flatMap(r => valuesOf(c, r)),
    given = c.opts ?? c.options?.().map(o => (typeof o === "string" ? o : o.label)),
    options = [...new Set(given ?? rows().sort())].filter(Boolean);
  return (
    <span className={`lb-pill ${chosen.length ? "on" : ""}`} data-say={c.say} data-say-title={c.l}>
      <Button
        kind="white"
        endContent={chosen.length ? undefined : <Icon name="chevron-down" size={13} />}
        label={chosen.length ? chosen.join(", ") : all}
        aria-haspopup="menu"
        aria-label={`${c.l}: ${chosen.length ? chosen.join(", ") : all}`}
        data-lb-pill={col}
        onClick={e => setBy(e.currentTarget)}
      />
      {chosen.length ? (
        <Hit label={`Show ${all.toLowerCase()}`} className="lb-x" data-lb-x={col} onClick={() => T.dropFilter(at)}>
          <Icon name="x" size={11} />
        </Hit>
      ) : null}
      {by ? (
        <Menu
          by={by}
          label={c.l}
          onClose={() => setBy(null)}
          items={[
            { label: all, icon: chosen.length ? undefined : "check", run: () => T.pick(col, []) },
            ...options.map(v => ({
              label: v,
              icon: chosen.includes(v) ? "check" : undefined,
              run: () => T.pick(col, [v]),
              hooks: { "data-lb-value": v }
            }))
          ]}
        />
      ) : null}
    </span>
  );
}

/** the key that opens the search of a list, as the person's keyboard writes it */
const FIND_KEY = /Mac|iP(hone|ad)/.test(navigator.platform) ? "⌘F" : "Ctrl F";

/** the search as a button that opens to its left into the field; "/" and Cmd F open it, Escape or a press elsewhere closes it when
    empty, and with words in it it stays open */
export function SearchBox(p: { words: string; told: boolean; clear: () => void; children: ReactNode }) {
  const { words, clear, children } = p;
  const [asked, setAsked] = useState(false),
    open = asked || !!words || p.told,
    box = useRef<HTMLSpanElement>(null),
    /* drawn at once, so that the first letter typed after the press lands in the field */
    openIt = () => {
      flushSync(() => setAsked(true));
      const field = box.current?.querySelector<HTMLInputElement>("[data-t-q]");
      field?.focus();
      field?.select();
    };
  const opener = useRef(openIt);
  opener.current = openIt;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLElement && !!e.target.closest("input,textarea,[contenteditable=true]");
      const find = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "f";
      /* pressed again in the field, the browser's own find opens */
      if (find && box.current?.contains(document.activeElement)) return;
      if (!find && !(e.key === "/" && !typing && !e.metaKey && !e.ctrlKey)) return;
      e.preventDefault();
      e.stopPropagation();
      opener.current();
    };
    const away = (e: PointerEvent) => {
      /* a press on the same line keeps the field: closing it would move the button away from the pointer */
      const line = box.current?.closest(".ms-head") ?? box.current;
      if (e.target instanceof Node && !line?.contains(e.target)) setAsked(false);
    };
    addEventListener("keydown", key, true);
    addEventListener("pointerdown", away, true);
    return () => {
      removeEventListener("keydown", key, true);
      removeEventListener("pointerdown", away, true);
    };
  }, []);
  return (
    <span
      ref={box}
      className={`lb-search ${open ? "open" : ""}`}
      onClickCapture={e => {
        if (e.target instanceof Element && e.target.closest("[data-mt-esc]")) {
          setAsked(false);
          clear();
        }
      }}
      onKeyDownCapture={e => {
        if (e.key === "Escape" && !words) {
          setAsked(false);
          if (e.target instanceof HTMLElement) e.target.blur();
        }
      }}
    >
      <Hit
        label={`Search (${FIND_KEY})`}
        className="ms-btn white"
        data-lb-search=""
        aria-expanded={open}
        aria-keyshortcuts="Meta+F Control+F /"
        onClick={openIt}
      >
        <Icon name="search" size={14} />
        <span className="lb-word">Search</span>
        <kbd>{FIND_KEY}</kbd>
      </Hit>
      <span className="lb-field">{children}</span>
      {words ? <Button kind="icon" small icon="x" label="Clear the search" data-lb-clear="" onClick={clear} /> : null}
    </span>
  );
}
