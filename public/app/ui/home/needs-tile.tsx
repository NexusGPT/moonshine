/* The open needs by closing date. A first press narrows the whole page to one need, a second opens it. */
import "./needs-list.css";
import { useState } from "react";
import { Hit } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { Menu } from "../../_kit/react/popup.tsx";
import { closesIn } from "../need-dates.ts";
import { Logo } from "../need-parts.tsx";
import { createNeed, openNeed, startNeed } from "../needs-list.ts";
import { APPWORDS } from "../words.ts";
import type { Ctx } from "./ctx.ts";
import type { NeedFact } from "./facts.ts";
import type { Tile } from "./grid.ts";

const short = (s: string) => {
  const m = /^(\d{1,2}) (\w{3})\w*/.exec(s);
  if (m) return `${m[1]} ${m[2]}`;
  const d = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return d ? `${+d[3]} ${new Date(+d[1], +d[2] - 1, 1).toLocaleString("en-US", { month: "short" })}` : s;
};

export function Needs({ c, tile }: { c: Ctx; tile: Tile }) {
  const { F, page, K, X } = c,
    [requests, setRequests] = useState<HTMLElement | null>(null),
    stage = Math.max(0, c.stage),
    o = tile.o ?? {};
  const shown = F.needs.filter(n => !page.client || n.client === page.client);
  const by = o.ord === "name" ? "name" : o.ord === "rev" ? "rev" : "date";
  const rows = [...shown].sort((a, b) =>
    c.stage > 0 || by === "rev"
      ? b.now[stage] - a.now[stage]
      : by === "name"
        ? a.need.localeCompare(b.need)
        : (a.left ?? 9999) - (b.left ?? 9999)
  );
  const mx = Math.max(1, ...rows.map(n => n.now[stage])),
    big = Math.max(1, ...rows.map(n => n.cum[0]));
  const press = (n: NeedFact) => (page.need === n.key ? openNeed(K, X, n.n) : c.setNeed(n.key));
  return (
    <>
      <div className="th">
        <h2>
          {/* the title opens the Needs page */}
          <Hit className="ttl9" label="Open needs" data-x="needs" data-go="o01-needs" data-hm-all="">
            Open needs
          </Hit>
        </h2>
        <div className="end">
          <span className="hd7">{stage ? APPWORDS.stage(stage) : "To review"}</span>
        </div>
      </div>
      <div className="body">
        <div
          className={`nt ${o.dt === 0 ? "no-dt" : ""} ${o.mf === 0 ? "no-mf" : ""}`}
          data-hm-needs=""
          data-hm-recent=""
        >
          {rows.map(n => (
            <Hit
              key={n.i}
              className={`nr ${page.need === n.key ? "on" : ""}`}
              label={`${n.need}, ${n.client}`}
              aria-pressed={page.need === n.key}
              data-s-open={n.i}
              data-open=""
              onClick={() => press(n)}
              onDoubleClick={() => openNeed(K, X, n.n)}
            >
              <Logo K={K} n={n.n} size="sm" />
              <span className="nm">
                <b>{n.need}</b>
                <small>
                  {n.client}
                  {n.paused ? " · paused" : ""}
                </small>
              </span>
              <span className={`dt ${n.left != null && n.left < 14 ? "l" : ""} ${n.closes ? "" : "none"}`}>
                <b>{n.closes ? short(n.closes) : "No date"}</b>
                <small>
                  {n.left == null ? "" : n.left < 0 ? `${-n.left} d late` : closesIn(n.left).replace("Closes in ", "")}
                </small>
              </span>
              <span className="mf" data-x="mini">
                {n.cum.map((v, i) => (
                  <i
                    key={APPWORDS.stage(i)}
                    className={c.stage === i ? "h" : ""}
                    style={{ height: `${Math.max(7, Math.sqrt(v / big) * 100)}%`, background: n.colour }}
                  />
                ))}
              </span>
              <span className="qn">
                <b>{n.now[stage]}</b>
                <u>
                  <i style={{ width: `${(n.now[stage] / mx) * 100}%`, background: n.paused ? "#b4bac6" : n.colour }} />
                </u>
              </span>
            </Hit>
          ))}
          {!rows.length ? <div className="no7">No open need</div> : null}
        </div>
        {o.cr !== 0 && F.requests.length ? (
          <>
            <Hit
              className="st7 cr7"
              data-hm-crm=""
              label={`CRM requests, ${F.requests.length} with no need`}
              aria-haspopup="menu"
              onClick={e => setRequests(e.currentTarget)}
            >
              <Icon name="database" />
              <b data-x="crm">CRM requests</b>
              <span>{F.requests.length} with no need</span>
              <span className="o">
                Open
                <Icon name="chevron-down" size={12} />
              </span>
            </Hit>
            {requests ? (
              <Menu
                by={requests}
                label="CRM requests"
                onClose={() => setRequests(null)}
                items={F.requests.map((r, i) => ({
                  /* two requests may read alike: the menu tells its lines apart by their words */
                  label: `${r.title}, ${r.client}${F.requests.findIndex(o => o.title === r.title && o.client === r.client) === i ? "" : ` (${i + 1})`}`,
                  icon: "briefcase",
                  end: r.date?.replace(/^Received /, ""),
                  /* the sample's requests are known by their place, the CRM's by their id */
                  run: () => (X.real ? startNeed(K, r.line) : createNeed(K, X, r.line))
                }))}
              />
            ) : null}
          </>
        ) : null}
      </div>
    </>
  );
}
