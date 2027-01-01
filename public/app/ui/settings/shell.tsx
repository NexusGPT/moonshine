/* Settings is one page with four tabs: the person's account, the members of the team, its rules of contact and the services.
   Account and Connections are the view o01-connections; Members and Rules are the view o01-team. This is the page around them:
   the list of tabs at the left and the tab's own part beside it. */
import { type ReactNode, useEffect, useReducer, useRef } from "react";
import type { App } from "../../../../src/screen-types.ts";
import { Hit } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { useGlide } from "../../_kit/react/glide.ts";
import { useCut } from "../../_kit/react/tabs.tsx";
import { CONN } from "../screen-connections.ts";
import { CREW } from "../screen-team.ts";
import "./settings.css";
import "./people.css";

export type Tab = "account" | "members" | "rules" | "connections";

const TABS: [group: string, items: [Tab, string, string][]][] = [
  ["You", [["account", "Account", "user-round"]]],
  [
    "Team",
    [
      ["members", "Members", "users-round"],
      ["rules", "Rules of contact", "shield-check"]
    ]
  ],
  ["Moonshine", [["connections", "Connections", "plug"]]]
];

/* each tab has its own address, so that a reload stays on it */
function goTo(K: App, tab: Tab) {
  if (tab === "account" || tab === "connections") {
    CONN.N.tab = tab === "account" ? "account" : "connectors";
    K.go("o01-connections", tab === "account" ? "state=account" : "");
  } else {
    K.go("o01-team", tab === "rules" ? "state=rules" : "");
    /* the screen starts its values again at another state of the address: that first, then the tab holds */
    CREW.follow(K, K.state());
    CREW.tab(tab);
  }
  CONN.redraw();
}

export function Settings({ K, tab, children }: { K: App; tab: Tab; children: ReactNode }) {
  const [, draw] = useReducer((n: number) => n + 1, 0),
    nav = useRef<HTMLElement>(null);
  /* on a phone the tabs are one line that scrolls */
  useCut(nav, tab);
  const { mark, under } = useGlide(nav, ".st-tab.on", ".st-tab", "data-st-tab");
  /* the connectors are read for the count of what is broken, on every tab */
  useEffect(() => void CONN.open().then(draw), []);
  const broken = CONN.N.cards ? CONN.groups().attention.length : 0;
  return (
    <div className="st-pg">
      <nav ref={nav} className="st-nav" aria-label="Settings">
        <span ref={under} className="gl-under" aria-hidden="true" />
        <span ref={mark} className="gl-mark" aria-hidden="true" />
        <b className="st-title">Settings</b>
        {TABS.map(([group, items]) => (
          <div key={group} className="st-group">
            <small>{group}</small>
            {items.map(([id, label, icon]) => (
              <Hit
                key={id}
                label={label}
                className={`st-tab ${tab === id ? "on" : ""}`}
                aria-current={tab === id ? "page" : undefined}
                data-st-tab={id}
                data-s-tab={id === "members" || id === "rules" ? id : undefined}
                onClick={() => goTo(K, id)}
              >
                <Icon name={icon} />
                <span>{label}</span>
                {id === "connections" && broken ? <em>{broken}</em> : null}
              </Hit>
            ))}
          </div>
        ))}
      </nav>
      <div className="st-bd">
        <div key={tab} className="st-col">
          {children}
        </div>
      </div>
    </div>
  );
}
