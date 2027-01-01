/* The assessment of a new need, on the list and sheet of the app (criteria/assess.tsx): the drafted and the typed criteria, the
   questions for the call, their weights and written levels. Every change goes into the draft. */

import { Button } from "@astryxdesign/core/Button";
import { IconButton } from "@astryxdesign/core/IconButton";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useEffect, useState } from "react";
import type { NewNeedCriterion } from "../../../../src/screen-types-answers.ts";
import { Html, Icon } from "../../_kit/react/kit.tsx";
import { type Action, Menu } from "../../_kit/react/popup.tsx";
import { AiSampleLine } from "../ai-sample-line.ts";
import { AssessSheet, type Criterion9, type Kind9 } from "../criteria/assess.tsx";
import { isMine, keepMine } from "../criteria/window.ts";
import { SaidLine } from "../missing.tsx";
import { calibrateOff, nothingConnected, notReady } from "../not-connected.ts";
import { Head } from "../search/window.tsx";
import { AppStore } from "../store.ts";
import { APPBRAND, APPSERVICE } from "../words.ts";
import { decide } from "./clarify.ts";
import { add, remove, setWeight, undo } from "./list.ts";
import { changed, read } from "./read.ts";
import { inSearch, isEmpty } from "./search.ts";
import { again, S, set } from "./state.ts";
import { even, source, takeOver, weightsSaid } from "./weights.ts";

const kindOf = (c: NewNeedCriterion): Kind9 =>
  S.calls.includes(c) ? "ask" : c.must ? "must" : c.priority === "important" ? "important" : "nice";
const find = (id: string) => [...S.ac, ...S.calls].find(c => c.id === id);
const touched = (c: NewNeedCriterion) => {
  if (c.drafted) S.dtouch = true;
};

const bare = (t: string) =>
  t
    .trim()
    .replace(/[.\s]+$/, "")
    .toLowerCase();
const repeats = (text: string, name: string) => bare(text) === bare(name);

/** the answer the hiring team gave to a question for the call: it goes into the brief of the need */
function Answer({ id }: { id: string }) {
  const c = S.calls.find(x => x.id === id);
  if (!c) return null;
  return (
    <div className="nn-answer">
      <TextInput
        size="sm"
        label="Answer for the brief"
        placeholder="What the hiring team said"
        value={S.answers[c.name] ?? ""}
        onChange={v => set({ answers: { ...S.answers, [c.name]: v.slice(0, 500) } })}
        data-brief-answer={c.id}
      />
    </div>
  );
}

const items = (): Criterion9[] =>
  [...S.ac, ...S.calls].map(c => ({
    id: c.id,
    name: c.name,
    /* a text that only repeats the name is not said again */
    what: [c.what, c.def].find(t => t && !repeats(t, c.name)) ?? "",
    kind: kindOf(c),
    weight: S.w[c.id] || 0,
    callMust: c.callMust,
    levels: S.levels[c.id],
    said:
      S.srch && !isEmpty(S.srch) && !S.sfields && !S.calls.includes(c)
        ? inSearch(S.srch, c, S.jd)
          ? "In the search"
          : "Not in the search"
        : undefined,
    quote: !c.quote ? "" : repeats(c.quote, c.name) ? "From the job text" : `From the job text: “${c.quote}”`
  }));

function place(id: string, kind: Kind9) {
  const c = find(id);
  if (!c) return;
  const choice = kind === "ask" ? (c.must ? "callMust" : "call") : kind;
  decide(S, c, choice, even);
  again();
}

function added(kind: Kind9) {
  if (kind !== "ask") return add(kind);
  decide(S, { name: "New question", suggestion: true }, "call", even);
  again();
}

/** whose weights these are, and the way back to the ones of the client once they were set by hand */
function WeightsOf() {
  if (!S.ac.some(c => !c.must)) return null;
  const src = source();
  return (
    <div className="nn-line">
      <small data-s-wsrc="">
        {src.title}. {src.said}.{src.list ? ` ${weightsSaid(src.list)}` : ""}
      </small>
      {src.from === "hand" ? (
        <Button
          size="sm"
          variant="ghost"
          label="Back to the weights of the client"
          data-s-wreset=""
          onClick={() => {
            takeOver();
            again();
          }}
        />
      ) : null}
    </div>
  );
}

export type View = "sheet" | "calibrate";

/** a criterion written in the empty state takes its group at once */
function written(name: string, kind: Kind9, what?: string) {
  decide(S, { name, suggestion: true }, kind === "ask" ? "call" : kind, even);
  const c = [...S.ac, ...S.calls].find(x => x.name === name);
  if (c && what) Object.assign(c, { def: what, what });
  again();
}

/** one quiet line at the foot for each thing there is to say of the list */
function Foot() {
  const stale = changed() && !notReady("ai-steps"),
    missing = nothingConnected("ai-steps"),
    sample = !missing && S.ai === "ok" && S.aiSample && S.ac.some(c => c.drafted);
  return (
    <div className="nn-foot-lines">
      <SaidLine said={missing} />
      {sample ? <Html html={AiSampleLine.html(true)} className="nn-sample" /> : null}
      {stale ? (
        <div className="nn-line" data-s-txchg="">
          <small>The job text changed since {APPBRAND.name} drafted these criteria. Those you added stay.</small>
          <Button
            size="sm"
            variant="ghost"
            label="Draft again from the text"
            isLoading={S.reading}
            data-s-redraft=""
            onClick={() => read()}
          />
        </div>
      ) : null}
      {S.wline ? (
        <small className="nn-line" data-s-wline="">
          {S.wline}
        </small>
      ) : null}
      {S.undo ? (
        <div className="nn-line" data-s-undoline="">
          <small>“{S.undo.c.name}” removed.</small>
          <Button size="sm" variant="ghost" label="Undo" data-s-undo="" data-tip="Undo  Z" onClick={undo} />
        </div>
      ) : null}
      <WeightsOf />
    </div>
  );
}

/* what was read from the text and not opened yet says so on its line, in amber */
const Unopened = ({ ids }: { ids: string[] }) =>
  ids.length ? (
    <style>{`${ids.map(id => `.nn-assess [data-cr-row="${id}"]::after`).join(",")}{content:"To check"}`}</style>
  ) : null;

export function Assessment({ onCalibrate, onDone }: { onCalibrate: () => void; onDone: () => void }) {
  const list = items(),
    [picked, setPicked] = useState(""),
    shown = list.some(c => c.id === picked) ? picked : (list[0]?.id ?? ""),
    draft = !notReady("ai-steps") && !!S.jd.trim() && !S.drafted && !changed(),
    seen = S.seen.rows ?? [],
    [more, setMore] = useState<HTMLElement | null>(null),
    acts: Action[] = [
      ...(draft
        ? [
            {
              label: "Draft from the job text",
              icon: "sparkles",
              run: () => void read(),
              off: S.reading,
              hooks: { "data-s-redraft": "" }
            }
          ]
        : []),
      { label: "Add criterion", icon: "plus", run: () => add(), hooks: { "data-s-addwin": "" } },
      ...(APPSERVICE.searchScores
        ? []
        : [
            {
              label: "Calibrate",
              icon: "scale",
              run: onCalibrate,
              off: !!calibrateOff(),
              why: calibrateOff()?.why,
              hooks: { "data-s-view": "calibrate" }
            }
          ])
    ];
  /* the line whose card is shown has been looked at */
  useEffect(() => {
    if (shown && !S.seen.rows?.includes(shown)) set({ seen: { ...S.seen, rows: [...(S.seen.rows ?? []), shown] } });
  }, [shown]);
  return (
    <>
      <Unopened ids={[...S.ac, ...S.calls].filter(c => c.drafted && !seen.includes(c.id)).map(c => c.id)} />
      <Head
        title="Assessment criteria"
        actions={
          <>
            <IconButton
              size="sm"
              variant="ghost"
              label="More"
              icon={<Icon name="ellipsis" />}
              data-as-more=""
              onClick={e => setMore(more ? null : e.currentTarget)}
            />
            <Button size="sm" variant="primary" label="Done" data-s-done="" onClick={onDone} />
          </>
        }
      />
      {more ? <Menu by={more} label="Assessment criteria" items={acts} onClose={() => setMore(null)} /> : null}
      <AssessSheet
        items={list}
        picked={shown}
        onPick={setPicked}
        onEdit={(id, { name, what }) => {
          const c = find(id);
          if (!c) return;
          if (name !== undefined) {
            /* the answer goes with its question when the words of the question change */
            if (S.answers[c.name]) S.answers = { ...S.answers, [name]: S.answers[c.name] };
            c.name = name;
          }
          if (what !== undefined) Object.assign(c, { what, def: what });
          c.isNew = true;
          touched(c);
          again();
        }}
        onKind={place}
        onCallMust={(id, on) => {
          decide(S, find(id), on ? "callMust" : "call", even);
          again();
        }}
        onWeight={(id, to) => {
          const c = find(id);
          if (c) setWeight(c, to);
        }}
        onLevels={(id, levels) => {
          S.levels = { ...S.levels, [id]: levels };
          again();
        }}
        onRemove={id => {
          const c = find(id);
          if (!c) return;
          if (c.drafted) S.dropped = [...S.dropped, c.name];
          if (S.calls.includes(c)) {
            S.calls = S.calls.filter(x => x !== c);
            /* the next reading waits to be asked for, or it would bring the question back */
            touched(c);
            again();
          } else remove(c);
        }}
        onAdd={added}
        saved={id => isMine(find(id)?.name ?? "")}
        onSave={id => {
          const c = find(id);
          if (!c) return;
          keepMine({ name: c.name, desc: c.what || c.def || c.name, must: !!c.must });
          AppStore.save("spec");
          again();
        }}
        headless
        onWrite={written}
      />
      <Answer id={shown} />
      <Foot />
    </>
  );
}
