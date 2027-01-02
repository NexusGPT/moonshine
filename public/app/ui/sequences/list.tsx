/* The list of sequences: the period and the new one in the head, the strip of where people are lost, and the table of the app. */
import { useMemo, useState } from "react";
import type { App } from "../../../../src/screen-types.ts";
import { Button, Hit } from "../../_kit/react/button.tsx";
import { Faces } from "../../_kit/react/kit.tsx";
import { Head } from "../../_kit/react/page.tsx";
import { Segment } from "../../_kit/react/tabs.tsx";
import { travel } from "../../_kit/react/travel.ts";
import { addressOf } from "../person/address.ts";
import { SEQ } from "../screen-sequences.ts";
import { drawValue } from "../table/draw.tsx";
import type { Col } from "../table/model.ts";
import { FilterPill } from "../table/barline.tsx";
import { BigTable } from "../table/table.tsx";
import { CountsLost } from "./counts-lost.tsx";
import { readsOf, stampOf, useFigures } from "./figures.ts";
import { type Counts, funnelOf } from "./funnel.ts";
import { channelsOf, figure, listModel, ownerNames, shown } from "./list-model.ts";
import { More } from "./more.tsx";
import { Ci, Mark, Path, subOf } from "./signs.tsx";
import { Strip } from "./strip.tsx";
import { emptyWords } from "./empty.tsx";
import { StartAsk, TickedBar } from "./ticked.tsx";
import { nextSaid, useQueue } from "./queue-data.ts";
import { Titles } from "./titles.tsx";
import { plural } from "../words.ts";
import type { Seq } from "./types.ts";
import "../say/index.ts";

const start = (K: App, rows: Seq[]) => {
  for (const s of rows) SEQ.turn(K, s.id, "active");
  K.redraw();
};
/** pauses them, with an "Undo" that gives each back as it was */
const pause = (K: App, rows: Seq[]) => {
  const were = rows.map(s => ({ s, owner: s.owner }));
  const done = were.filter(({ s }) => SEQ.turn(K, s.id, "paused"));
  if (!done.length) return;
  K.redraw();
  K.toast(
    done.length === 1 ? `${done[0].s.name} paused. Nothing leaves` : `${done.length} paused. Nothing leaves`,
    () => {
      for (const { s, owner } of done) SEQ.turn(K, s.id, "active", { owner });
      K.redraw();
    }
  );
};

export function Listed({ K }: { K: App }) {
  const [, turned] = useState(0),
    [slot, setSlot] = useState<HTMLDivElement | null>(null),
    [live] = useState<{ counts: Counts | null }>(() => ({ counts: null })),
    [starting, setStarting] = useState<Seq[] | null>(null),
    T = useMemo(
      () =>
        listModel(K, {
          open: s => travel(() => SEQ.openOne(K, s.id)),
          redraw: () => K.redraw(),
          counts: () => live.counts,
          start: rows => (rows.length > 1 ? setStarting(rows) : start(K, rows)),
          pause: rows => pause(K, rows),
          archive: (rows, on) => {
            for (const s of rows) SEQ.setArchived(s, on);
            K.redraw();
            K.toast(on ? "Archived. Nothing goes out from it" : "Restored from the archive", () => {
              for (const s of rows) SEQ.setArchived(s, !on);
              K.redraw();
            });
          }
        }),
      [K, live]
    ),
    { queue } = useQueue(K, (SEQ.Q.seqs ?? []).map(s => s.state).join()),
    now = T.look(),
    view = T.state.view,
    funnel = funnelOf(
      readsOf(K),
      now.rows.filter(s => s.state !== "draft" && s.state !== "archived"),
      useFigures(shown.period, stampOf()),
      shown.period
    ),
    longest = Math.max(14, ...(SEQ.Q.seqs ?? []).map(s => SEQ.dayAt(s)));

  live.counts = useFigures(0, stampOf());

  const cell = (c: Col<Seq>, s: Seq) => {
    const f = figure(K, s);
    switch (c.id) {
      case "act":
        return s.state === "active" || s.state === "paused" ? (
          <Button
            kind="quiet"
            label={`${s.name} is active`}
            className={`sq-sw ${s.state === "active" ? "on" : ""}`}
            role="switch"
            aria-checked={s.state === "active"}
            data-sq-switch={s.id}
            onClick={() => {
              const to = s.state === "active" ? "paused" : "active";
              const owner = s.owner;
              if (!SEQ.turn(K, s.id, to)) return;
              K.redraw();
              K.toast(to === "active" ? `${s.name} runs again` : `${s.name} paused. Nothing leaves`, () => {
                SEQ.turn(K, s.id, to === "active" ? "paused" : "active", { owner });
                K.redraw();
              });
            }}
          />
        ) : (
          <span className="sq-tag">{s.state === "draft" ? "Draft" : "Archived"}</span>
        );
      case "path":
        return <Path steps={s.steps} most={longest} />;
      case "ppl":
        return (
          <span
            className="sq-prog"
            data-sq-people=""
            data-say="sequences:added"
            data-say-line={`${f.contacted} messaged · ${f.rep} replied`}
          >
            <span>
              <i style={{ width: `${s.people ? (f.contacted / s.people) * 100 : 0}%` }} />
              <i className="r" style={{ width: `${s.people ? (f.rep / s.people) * 100 : 0}%` }} />
            </span>
            <b className="num">{s.people}</b>
          </span>
        );
      case "rate":
        return f.rate != null ? (
          <span
            className={`sq-rate ${f.rate >= 50 ? "hi" : f.contacted > 1 && f.rate < 34 ? "lo" : ""}`}
            data-say="sequences:rate"
            data-say-line={`${f.rep} of ${f.contacted}`}
          >
            <b className="num">{f.rate}%</b>
            <small>
              {f.rep} of {f.contacted}
            </small>
          </span>
        ) : null;
      case "due": {
        /* what leaves, as the queue and the calendar of the Rules tab count it */
        const said = nextSaid(queue, s.id);
        return said.today ? (
          <span data-say="sequences:next">
            <Button
              kind="quiet"
              label={`${said.today} today`}
              className="sq-today"
              onClick={() => SEQ.pickView(K, "queue")}
            />
          </span>
        ) : said.words ? (
          <span className="sq-q" data-say="sequences:next">
            {said.words}
          </span>
        ) : null;
      }
      case "int":
        return live.counts?.get(s.id)?.some(x => x.interested) ? (
          <span data-say="sequences:interested">{drawValue(c.kind, c.v(s), [], [])}</span>
        ) : (
          <span />
        );
      case "own":
        return (
          <span data-say="sequences:owners" data-say-line={ownerNames(K, s).join(", ")}>
            <Faces who={SEQ.owners(K, s)} size={20} />
          </span>
        );
      case "chn":
        return (
          <span className="sq-chips">
            {s.steps
              .map(x => x.ch)
              .filter((ch, i, all) => all.indexOf(ch) === i)
              .map(ch => (
                <Ci key={ch} ch={ch} small />
              ))}
            {channelsOf(s).length ? null : "None"}
          </span>
        );
      default:
        return drawValue(c.kind, c.v(s), [], []);
    }
  };

  return (
    <div className="sq sq-ls">
      <Head className="lb-head" title={<Titles K={K} on="list" />}>
        <div className="lb-slot" ref={setSlot} />
        <More K={K} T={T} />
        <Button kind="dark" icon="plus" label="New sequence" data-sq-new="" onClick={() => SEQ.startNew(K)} />
      </Head>
      {starting ? (
        <StartAsk
          K={K}
          rows={starting}
          onClose={() => setStarting(null)}
          onStart={() => {
            setStarting(null);
            start(K, starting);
          }}
        />
      ) : null}
      <BigTable
        K={K}
        T={T}
        bar={slot}
        pilled={["cln"]}
        pills={
          <>
            <span data-say="sequences:clientfilter">
              <FilterPill T={T} col="cln" all="All clients" />
            </span>
            <Segment
              label="Period"
              value={String(shown.period)}
              items={[
                { id: "7", label: "7 days", hooks: { "data-say": "sequences:period" } },
                { id: "30", label: "30 days", hooks: { "data-say": "sequences:period" } },
                { id: "0", label: "All", hooks: { "data-say": "sequences:period" } }
              ]}
              onChange={v => {
                shown.period = v === "7" ? 7 : v === "30" ? 30 : 0;
                turned(n => n + 1);
              }}
            />
          </>
        }
        between={
          view === "dr" || view === "ar" ? null : (
            <>
              <CountsLost />
              <Strip K={K} funnel={funnel} onPerson={i => K.P[i] && K.go("o01-person", addressOf(K.P[i]))} />
            </>
          )
        }
        draw={{
          name: s => (
            <Hit label={s.name} className="sq-nm" data-sq-row={s.id} onClick={() => T.spec.open(s.id)}>
              <span className="sq-nmi">
                <Mark K={K} s={s} />
                <span>
                  <b>{s.name}</b>
                  <small>{subOf(K, s)}</small>
                </span>
              </span>
            </Hit>
          ),
          cell
        }}
        bulk={<TickedBar K={K} T={T} />}
        none={emptyWords(T, {
          all: "No sequence in use yet",
          mine: "No sequence of yours is in use",
          low: "No sequence has few replies",
          dr: "No draft yet",
          ar: "Nothing archived"
        })}
        card={s => (
          <div className="sq-card" data-sq-row={s.id}>
            <Mark K={K} s={s} />
            <span>
              <b>{s.name}</b>
              <small>{subOf(K, s)}</small>
              <span className="ms-tfoot">
                <Path steps={s.steps} most={longest} W={140} />
                <small>{plural(s.people, "person", "people")}</small>
              </span>
            </span>
          </div>
        )}
      />
    </div>
  );
}
