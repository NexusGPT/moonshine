/* The search window over a need (its Searches tab): the fields, a job description, similar people, a Boolean. */

import "../say/index.ts";
import { DefaultPlace } from "../searches/default-place.tsx";
import { Button } from "@astryxdesign/core/Button";
import { useEffect, useState } from "react";
import type { App, SearchField } from "../../../../src/screen-types.ts";
import { Button as KitButton } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { Menu } from "../../_kit/react/popup.tsx";
import { SaidLine } from "../missing.tsx";
import { missing } from "../search-asked.ts";
import { pressSource } from "./box.tsx";
import { keepPreset } from "./manual.ts";
import { Counted, Pane, type Way, Ways, Who } from "./pane.tsx";
import { LeftOut } from "./rules.tsx";
import { askCount, canRun, readText as readRun, run } from "./run.ts";
import { SayBox } from "./say.tsx";
import { Sheet } from "./sheet.tsx";
import { Similar, SimilarFoot } from "./similar.tsx";
import { asked, COUNT, data, M, MST, sources, way } from "./state.ts";
import { BooleanText, JobDescription } from "./texts.tsx";
import { Tweak } from "./tweak.tsx";
import { Understood, useUnderstood } from "./understood.tsx";
import { putValue, type SearchValue } from "./values.ts";
import { closeWay, isWay } from "./visit.ts";
import { Cancel, Frame } from "./window.tsx";
import "./search.css";

/** the state of the page or of the need for a way of the switch, and back */
export const stateOfWay = (w: Way) => (w === "say" ? "jd" : w);
export const wayOfState = (state: string): Way => {
  const w = way(state);
  return w === "similar" || w === "boolean" || w === "manual" ? w : "say";
};

/** what a change in words gives, written into the need's own fields */
function applyTo(K: App, v: SearchValue) {
  putValue(data(K).groups, v);
  data(K).save("groups");
  K.redraw();
}

/** under the fields: the change in words, and who is always left out */
export const Foot = (props: { K: App; groups: SearchField[]; apply: (v: SearchValue) => void }) => (
  <div className="sw-foot">
    <Tweak {...props} />
    <LeftOut X={data(props.K)} />
  </div>
);

/** what stands in the left side of the window for a way that is not the sentence */
export function WayBody({ K, state }: { K: App; state: string }) {
  const X = data(K),
    id = way(state);
  if (id === "manual")
    return (
      <Sheet
        K={K}
        groups={X.groups}
        sources={{ on: M.src, press: s => pressSource(K, s) }}
        first={MST[state] ? M.grp : null}
      />
    );
  if (id === "similar")
    return (
      <div data-s-sheet="similar">
        <Similar K={K} />
      </div>
    );
  if (id === "boolean")
    return (
      <div data-s-sheet="boolean">
        <BooleanText K={K} />
      </div>
    );
  return (
    <div data-s-sheet="jd">
      <JobDescription K={K} />
    </div>
  );
}

export function WaySide({ K, state }: { K: App; state: string }) {
  const X = data(K),
    id = way(state);
  return (
    <>
      {id === "manual" ? (
        <Counted K={K} groups={X.groups} sources={M.src} />
      ) : (
        <Who
          K={K}
          count={X.real ? { n: null, said: "Counted when the search runs" } : { n: COUNT[id] ?? null, said: "" }}
          sources={M.src}
          place={<DefaultPlace of={{ crit: X.groups, needPlace: X.open?.place ?? "" }} />}
        />
      )}
      {id === "similar" ? <SimilarFoot K={K} /> : null}
      {id !== "similar" && !asked() ? <SaidLine said={missing(sources())} /> : null}
    </>
  );
}

/** the sentence of the box is run: the window closes and the need reads it where the tab stands */
export function runSentence(K: App, corrected?: SearchField[]) {
  /* a file in the box is read with the sentence typed beside it */
  const text = [M.file?.text ?? "", M.file ? M.fq : M.q].join("\n").trim();
  if (!text) return;
  if (corrected) {
    /* a person set a field right: what stands under the sentence is what runs, read again by nobody */
    const fields: NonNullable<typeof M.read>["fields"] = {};
    for (const g of corrected)
      if (g.inc.length || g.exc.length)
        fields[g.id] = { inc: [...g.inc], exc: [...g.exc], range: g.range ? [...g.range] : null };
    M.read = { text, fields, kg: null, aiRead: null, count: null };
  }
  K.setState("loaded");
  if (corrected) askCount(K);
  else readRun(K, text);
  K.redraw();
}

/** over a need: the sentence, what it fills, and the job description under them */
function Sentence({ K, onJob, run }: { K: App; onJob: () => void; run: (g?: SearchField[]) => void }) {
  const understood = useUnderstood(K, M.q);
  latest.run = () => run(understood.corrected ? understood.groups : undefined);
  return (
    <SayBox
      K={K}
      run={latest.run}
      under={
        <>
          <Understood K={K} groups={understood.groups} changed={understood.changed} />
          <Button
            size="sm"
            variant="ghost"
            label="Use a job description"
            icon={<Icon name="file-text" />}
            data-s-job=""
            onClick={onJob}
          />
        </>
      }
    />
  );
}
/** what the header's button runs: the sentence box of the window that is open */
const latest: { run: () => void } = { run: () => {} };

/** "Keep as preset": a button, and on a phone a line of the "..." menu */
function Preset({ K }: { K: App }) {
  const [by, setBy] = useState<HTMLElement | null>(null),
    keep = () => keepPreset(K);
  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        label="Keep as preset"
        data-say="search:preset"
        className="sw-wide"
        icon={<Icon name="bookmark" />}
        data-s-preset=""
        onClick={keep}
      />
      <KitButton
        kind="icon"
        icon="ellipsis"
        label="More"
        aria-haspopup="menu"
        className="sw-narrow"
        onClick={e => setBy(e.currentTarget)}
      />
      {by ? (
        <Menu
          by={by}
          label="More"
          items={[{ label: "Keep as preset", icon: "bookmark", run: keep }]}
          onClose={() => setBy(null)}
        />
      ) : null}
    </>
  );
}

export function RunWay({ K, state }: { K: App; state: string }) {
  const id = way(state);
  return (
    <>
      {id === "manual" ? <Preset K={K} /> : null}
      <Button
        size="sm"
        variant="primary"
        label={id === "similar" ? "Use this search" : "Run search"}
        icon={<Icon name="play" />}
        isDisabled={!canRun(K, state) || (id !== "similar" && !asked())}
        data-tip="⌘↵"
        data-s-run=""
        onClick={() => run(K)}
      />
    </>
  );
}

/** opened by an address or a key, the window itself holds the focus: no ring stands on Cancel */
function useOnWindow(open: boolean) {
  useEffect(() => {
    if (!open) return;
    const wait = setTimeout(() => {
      const box = document.querySelector("dialog[open].sw-dialog");
      if (!(box instanceof HTMLElement) || !(document.activeElement instanceof HTMLButtonElement)) return;
      box.tabIndex = -1;
      box.focus({ preventScroll: true });
    });
    return () => clearTimeout(wait);
  }, [open]);
}

export function WayWindow({ K, state }: { K: App; state: string }) {
  useOnWindow(isWay(state));
  if (!isWay(state)) return null;
  const close = () => closeWay(K),
    /* over a need, Description is one box for a sentence; the job description is its second choice */
    sentence = wayOfState(state) === "say" && !M.job,
    flip = (job: boolean) => {
      M.job = job;
      K.redraw();
    };
  return (
    <Frame
      title="Search criteria"
      onClose={close}
      actions={
        <>
          <Cancel onClick={close} />
          {sentence ? (
            <Button
              size="sm"
              variant="primary"
              label="Run search"
              icon={<Icon name="play" />}
              isDisabled={!(M.q.trim() || M.file) || !asked()}
              data-tip="⌘↵"
              data-s-run=""
              onClick={() => latest.run()}
            />
          ) : (
            <RunWay K={K} state={state} />
          )}
        </>
      }
    >
      <Pane
        main={
          <>
            <Ways
              way={wayOfState(state)}
              of={["manual", "say", "similar", "boolean"]}
              pick={w => K.setState(stateOfWay(w))}
            />
            {sentence ? (
              <Sentence K={K} onJob={() => flip(true)} run={corrected => runSentence(K, corrected)} />
            ) : (
              <>
                {wayOfState(state) === "say" ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    label="Write a sentence"
                    icon={<Icon name="arrow-left" />}
                    onClick={() => flip(false)}
                  />
                ) : null}
                <WayBody K={K} state={state} />
                {wayOfState(state) === "manual" ? (
                  <Foot K={K} groups={data(K).groups} apply={v => applyTo(K, v)} />
                ) : null}
              </>
            )}
          </>
        }
        side={<WaySide K={K} state={state} />}
      />
    </Frame>
  );
}
