/* The menu: the brand, the search box, the six pages and the person. One button closes it to its icons, and they never move:
   the words leave first and come back last while the page follows the edge. On a phone the same parts stand in a sheet
   (phone.tsx). The clients are on the Clients page, Connections and Team under Settings, the Dashboard beside Home. */
import { useRef } from "react";
import type { App } from "../../../../src/screen-types.ts";
import { address } from "../../_kit/app.ts";
import { APPMARK } from "../../_kit/brand.ts";
import { Hit } from "../../_kit/react/button.tsx";
import { useGlide } from "../../_kit/react/glide.ts";
import { Html, Icon } from "../../_kit/react/kit.tsx";
import { O01INBOX } from "../screen-inbox.ts";
import { data } from "../search/state.ts";
import { shared } from "../shared.ts";
import { Account } from "./account.tsx";
import { FRAME, folded, show } from "./frame.ts";

export type Page = { go: string; label: string; icon: string; n?: number };

const inbox = (K: App) =>
  Number(O01INBOX?.waiting?.(K) ?? (data(K).real ? 0 : K.H.inbox_waiting || K.H.replies_waiting)) || 0;

/* a closed need is under Closed on the Needs page */
const openNeeds = (K: App) => {
  const X = data(K);
  return (X.needs || []).filter((n, i) => X.needOpen(n) && !X.isHidden(X.needs, i)).length;
};

export const menu = (K: App): Page[] => [
  { go: "o01-home", label: "Home", icon: "house" },
  { go: "o01-needs", label: "Needs", icon: "briefcase", n: openNeeds(K) },
  { go: "o01-people", label: "People", icon: "users" },
  { go: "o01-sequences", label: "Sequences", icon: "workflow" },
  { go: "o01-inbox", label: "Inbox", icon: "inbox", n: inbox(K) },
  { go: "o01-clients", label: "Clients", icon: "building-2" }
];

const PARENT: { [screen: string]: string } = {
  "o01-client": "o01-clients",
  "o01-dash": "o01-home",
  "o01-need": "o01-needs",
  "o01-criteria": "o01-needs",
  "o01-searches": "o01-needs",
  "o01-every-search": "o01-needs",
  "o01-search": "o01-needs"
};
/** the page of the menu the screen belongs to */
export const current = (K: App) => {
  const nav = shared.SCREENS?.[K.S.view]?.nav || K.S.view;
  return PARENT[nav] ?? nav;
};

function Item({ K, p, rail }: { K: App; p: Page; rail?: boolean }) {
  const on = chosen(K) === p.go,
    name = rail && p.n ? `${p.label}, ${p.n}` : p.label;
  return (
    <a
      className={`ni ${on ? "on" : ""}`}
      data-go={p.go}
      href={address(p.go)}
      aria-current={current(K) === p.go ? "page" : undefined}
      aria-label={rail && p.n ? name : undefined}
      data-tip={rail ? name : undefined}
      data-tip-side="right"
    >
      <Icon name={p.icon} size={14} />
      <span className="ni-t">{p.label}</span>
      {p.n ? <span className="cnt">{p.n}</span> : null}
    </a>
  );
}

/** the entry a list of places shows as chosen: the one under a finger or a mouse that is down, else the page's own */
export const chosen = (K: App) => FRAME.pressed || current(K);
/* the marker moves as the press starts, not when the page is drawn */
export function press(e: {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  target: EventTarget;
}) {
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || !(e.target instanceof Element)) return;
  const go = e.target.closest<HTMLElement>("a[data-go]")?.dataset.go;
  if (!go) return;
  show({ pressed: go });
  /* the click comes in the same turn as the release: the page is the menu's own again after it */
  const up = () => {
    removeEventListener("pointerup", up, true);
    removeEventListener("pointercancel", up, true);
    setTimeout(() => show({ pressed: "" }));
  };
  addEventListener("pointerup", up, true);
  addEventListener("pointercancel", up, true);
}

/** the lines of the menu; `skip` leaves out what a phone has in its bottom bar */
export function Pages({ K, rail, skip }: { K: App; rail?: boolean; skip?: string[] }) {
  const list = useRef<HTMLElement>(null),
    { mark, under } = useGlide(list, ".ni.on", ".ni", "data-go");
  return (
    <nav ref={list} className="nav" aria-label="Pages" onPointerDown={press}>
      <span ref={under} className="gl-under" aria-hidden="true" />
      <span ref={mark} className="gl-mark" aria-hidden="true" />
      {menu(K)
        .filter(p => !skip?.includes(p.go))
        .map(p => (
          <Item key={p.go} K={K} p={p} rail={rail} />
        ))}
    </nav>
  );
}

export const SearchButton = ({ rail }: { rail?: boolean }) => (
  <Hit
    label="Search or run"
    className="sfield"
    data-tip={rail ? "Search" : undefined}
    data-tip-side="right"
    onClick={() => show({ search: true, sheet: "" })}
  >
    <Icon name="search" />
    <span className="sf-t">Search</span>
    <kbd>{/Mac|iP(hone|ad)/.test(navigator.platform) ? "⌘K" : "Ctrl K"}</kbd>
  </Hit>
);

export function Side({ K }: { K: App }) {
  const rail = folded(),
    fold = `${rail ? "Open" : "Close"} menu`;
  return (
    <aside className="side" aria-label="Menu">
      <div className="brand">
        <Html html={APPMARK.named()} />
        <Hit
          label={fold}
          className="ib"
          data-act="collapse"
          data-tip={`${fold}  [`}
          data-tip-side="right"
          aria-expanded={!rail}
        >
          <Icon name="panel-left" />
        </Hit>
      </div>
      <SearchButton rail={rail} />
      <Pages K={K} rail={rail} />
      <Account K={K} rail={rail} />
    </aside>
  );
}
