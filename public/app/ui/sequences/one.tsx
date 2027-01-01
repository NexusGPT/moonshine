/* One sequence on the whole page: a head that stays, and the path, the people, the results or the rules under it. */

import { Banner } from "@astryxdesign/core/Banner";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useState } from "react";
import type { App } from "../../../../src/screen-types.ts";
import { useBack } from "../../_kit/react/back.ts";
import { Button, Hit } from "../../_kit/react/button.tsx";
import { Faces, Html, Icon } from "../../_kit/react/kit.tsx";
import { Menu } from "../../_kit/react/popup.tsx";
import { Tabs } from "../../_kit/react/tabs.tsx";
import { travel } from "../../_kit/react/travel.ts";
import { SaidLine } from "../missing.tsx";
import { held, nothingConnected } from "../not-connected.ts";
import { sampleTag } from "../sample-tag.ts";
import { SEQ } from "../screen-sequences.ts";
import { Path } from "./map.tsx";
import { Closed, Pill } from "./parts.tsx";
import { People } from "./people.tsx";
import { whySaid } from "./queue-words.ts";
import { Results } from "./results.tsx";
import { Rules } from "./rules.tsx";
import { Mark, subOf } from "./signs.tsx";
import { StepSide } from "./step.tsx";
import type { Seq } from "./types.ts";
import "../say/index.ts";

type Of = { K: App; s: Seq };

/** the name, which a click turns into a field: each letter is saved, an empty name is not */
function Name({ K, s }: Of) {
  const [typed, setTyped] = useState<string | null>(null);
  if (typed == null)
    return (
      <Hit label={`Rename ${s.name}`} className="sq-name" data-sq-name="" onClick={() => setTyped(s.name)}>
        {s.name}
        <Icon name="pencil" size={13} />
      </Hit>
    );
  return (
    <TextInput
      label="Name of the sequence"
      isLabelHidden
      hasAutoFocus
      value={typed}
      onChange={v => {
        setTyped(v);
        SEQ.rename(v);
      }}
      onEnter={() => K.redraw()}
      onKeyDown={e => {
        if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
      }}
      onBlur={() => {
        setTyped(null);
        K.redraw();
      }}
    />
  );
}

function Top({ K, s }: Of) {
  const all = (SEQ.Q.seqs ?? []).filter(x => x.state !== "archived"),
    at = all.findIndex(x => x.id === s.id),
    archived = s.state === "archived",
    paused = s.state === "paused",
    /* nothing starts again on a need that is closed */
    stops = s.state !== "draft" && !archived && !(paused && SEQ.needClosed(K, s)),
    add = !(s.fresh && s.steps.some(x => !x.ok)),
    closed = !!SEQ.needClosed(K, s),
    [more, setMore] = useState<HTMLElement | null>(null),
    next = (by: number) => {
      const n = all[(at + by + all.length) % all.length];
      if (n) SEQ.openOne(K, n.id);
    };
  return (
    <>
      <div className="sq-back">
        <Button
          kind="quiet"
          icon="arrow-left"
          label="Sequences"
          data-sq-back=""
          onClick={() => travel(() => SEQ.toList(K))}
        />
        {all.length > 1 && at >= 0 ? (
          <span>
            <Button kind="icon" small icon="chevron-up" label="Sequence before" onClick={() => next(-1)} />
            <Button kind="icon" small icon="chevron-down" label="Next sequence" onClick={() => next(1)} />
          </span>
        ) : null}
      </div>
      <header className="o01sq-head ms-head">
        <span className="sq-big">
          <Mark K={K} s={s} size={42} />
        </span>
        <span className="sq-title">
          <Name key={s.id} K={K} s={s} />
          <small>{subOf(K, s)}</small>
        </span>
        {sampleTag() ? <Html html={sampleTag()} /> : null}
        <span data-say={s.state === "active" || s.state === "paused" ? `sequences:${s.state}` : undefined}>
          <Pill of={SEQ.stateOf(s)} why={SEQ.stateOf(s).why} />
        </span>
        <Closed K={K} s={s} />
        <span data-say="sequences:owners">
          <Faces who={SEQ.owners(K, s)} size={20} />
        </span>
        <span className="sq-acts">
          {stops ? (
            <Button
              icon={paused ? "play" : "pause"}
              label={paused ? "Start again" : "Pause"}
              {...(paused ? held("messaging") : {})}
              data-sq-pause=""
              onClick={() => SEQ.pause(K)}
            />
          ) : null}
          {archived ? null : (
            <Button
              kind={add ? "dark" : "white"}
              icon="user-plus"
              label="Add people"
              data-sq-top=""
              isDisabled={closed}
              data-tip={closed ? "The need is closed" : undefined}
              onClick={() => SEQ.askPeople(K)}
            />
          )}
          <Button
            kind="icon"
            icon="ellipsis"
            label="More for this sequence"
            aria-haspopup="menu"
            onClick={e => setMore(e.currentTarget)}
          />
        </span>
        <Menu
          by={more}
          label="More for this sequence"
          onClose={() => setMore(null)}
          items={[
            { label: "Duplicate", icon: "copy", run: () => SEQ.duplicate(K) },
            {
              label: archived ? "Restore from the archive" : "Archive",
              icon: archived ? "archive-restore" : "archive",
              run: () => SEQ.archive(K)
            }
          ]}
        />
      </header>
    </>
  );
}

/** how far down the path starts, so that it ends at the foot of the window */
const fill = (el: HTMLDivElement | null) => {
  if (!el) return;
  /* by offsets, which the opening movement of the part does not shift */
  let top = 0;
  for (let at: Element | null = el; at instanceof HTMLElement; at = at.offsetParent) top += at.offsetTop;
  el.style.setProperty("--sq-top", `${Math.round(top)}px`);
};

/** the three parts from a pick to a running sequence, and the one thing to do now */
function Guide({ K, s }: Of) {
  const g = SEQ.guide(s),
    note = SEQ.fitNote(s),
    steps = [
      ["Pick a start", g.start],
      ["Check steps", g.check],
      ["Add people", g.add]
    ];
  return (
    <section className="sq-guide" data-sq-guide="">
      {note ? <Banner status="info" title={note} /> : null}
      <ol>
        {steps.map(([name, said], i) => (
          <li
            key={name}
            className={i < g.at ? "done" : i === g.at ? "now" : ""}
            aria-current={i === g.at ? "step" : undefined}
          >
            <i>{i < g.at ? <Icon name="check" size={11} /> : i + 1}</i>
            <b>{name}</b>
            <small>{said}</small>
          </li>
        ))}
      </ol>
      {g.next > -1 ? (
        <Button
          kind="dark"
          icon="arrow-right"
          label={`Check step ${g.next + 1}`}
          data-sq-step={String(g.next)}
          onClick={() => SEQ.edit(K, g.next)}
        />
      ) : null}
    </section>
  );
}

export function One({ K, s }: Of) {
  const { Q } = SEQ,
    why = SEQ.stateOf(s).why,
    sends = Object.values(Q.D.runs[s.id] || {}).reduce((a, r) => a + Object.keys(r.steps || {}).length, 0);
  useBack(() => SEQ.toList(K));
  return (
    <div className="sq sq-one" data-one="">
      <Top K={K} s={s} />
      <Tabs
        label="Parts of the sequence"
        className="sq-tabs"
        value={Q.tab}
        items={[
          { id: "path", label: "Path", hooks: { "data-sq-tab": "path", "data-say": "sequences:tabpath" } },
          {
            id: "people",
            label: "People",
            count: s.people || undefined,
            hooks: { "data-sq-tab": "people", "data-say": "sequences:tabpeople" }
          },
          {
            id: "res",
            label: "Results",
            count: sends || undefined,
            hooks: { "data-sq-tab": "results", "data-say": "sequences:tabresults" }
          },
          { id: "rules", label: "Rules", hooks: { "data-sq-tab": "rules", "data-say": "sequences:tabrules" } }
        ]}
        onChange={v => SEQ.pickTab(K, v)}
      />
      {why ? <Banner status="warning" title={whySaid(why)} /> : null}
      {s.state === "archived" || Q.over ? null : <SaidLine said={nothingConnected("messaging")} />}
      {s.fresh ? <Guide K={K} s={s} /> : null}
      <div className="sq-body" key={Q.tab}>
        {Q.tab === "people" ? (
          <People K={K} s={s} />
        ) : Q.tab === "res" ? (
          <Results K={K} s={s} />
        ) : Q.tab === "rules" ? (
          <Rules K={K} s={s} />
        ) : (
          <div className="sq-bd" ref={fill}>
            <Path K={K} s={s} />
            <StepSide K={K} s={s} />
          </div>
        )}
      </div>
    </div>
  );
}
