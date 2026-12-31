/* The window "Search criteria" for a draft, a need or a saved search: it edits a copy of the values and gives them back. What other
   builders import is written in docs/SEARCH-WINDOW.md. The windows of the page New search and of a need's Searches tab are in ways.tsx. */

import { Button } from "@astryxdesign/core/Button";
import { Dialog } from "@astryxdesign/core/Dialog";
import { IconButton } from "@astryxdesign/core/IconButton";
import { type ReactNode, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { App } from "../../../../src/screen-types.ts";
import { Html, Icon, Press } from "../../_kit/react/kit.tsx";
import { AiSampleLine } from "../ai-sample-line.ts";
import { typedOn } from "./change.ts";
import { prep } from "./lists.ts";
import { own } from "./manual.ts";
import { Counted, Pane, type Way, Ways } from "./pane.tsx";
import { readOf } from "./sentence.ts";
import { Sheet } from "./sheet.tsx";
import { data } from "./state.ts";
import { Understood } from "./understood.tsx";
import { copyOf, putValue, type SearchValue, searchValue } from "./values.ts";
import { Foot } from "./ways.tsx";
import { Describe, Expression, LikePeople, type Said } from "./window-ways.tsx";
import "./search.css";

export type { SearchValue } from "./values.ts";
export { putValue, searchValue } from "./values.ts";

export type Tabs = {
  list: { id: string; name: string }[];
  on: string;
  onPick: (id: string) => void;
  onAdd: () => void;
};

/** the frame of the window: a title, the searches, what can be done, and the body */
export function Frame(props: {
  title: ReactNode;
  sub?: ReactNode;
  tabs?: Tabs;
  actions: ReactNode;
  extra?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  [hook: `data-${string}`]: string;
}) {
  const { title, sub, tabs, actions, extra, onClose, children, ...hooks } = props;
  return (
    <Dialog
      {...hooks}
      isOpen
      purpose="form"
      onOpenChange={onClose}
      width={1000}
      maxHeight="92dvh"
      padding={0}
      className="ms-win sw sw-dialog"
      aria-label={typeof title === "string" ? title : undefined}
    >
      <Head title={title} sub={sub} tabs={tabs} extra={extra} actions={actions} />
      {children}
    </Dialog>
  );
}

/** on a phone the word gives way to the cross */
export const Cancel = ({ onClick }: { onClick: () => void }) => (
  <Button
    size="sm"
    variant="secondary"
    label="Cancel"
    className="sw-cancel"
    icon={<Icon name="x" />}
    data-s-close=""
    onClick={onClick}
  />
);

export const Head = (props: {
  title: ReactNode;
  sub?: ReactNode;
  tabs?: Tabs;
  extra?: ReactNode;
  actions: ReactNode;
}) => (
  <header className="sw-head">
    <h2>{props.title}</h2>
    {props.sub ? <small>{props.sub}</small> : null}
    {props.tabs ? (
      <div className="sw-tabs" role="tablist" aria-label="Searches">
        {props.tabs.list.map(t => (
          <Press
            key={t.id}
            label={t.name}
            role="tab"
            aria-selected={t.id === props.tabs?.on}
            onClick={() => props.tabs?.onPick(t.id)}
          >
            {t.name}
          </Press>
        ))}
        <IconButton
          size="sm"
          variant="ghost"
          label="New search"
          tooltip="New search"
          icon={<Icon name="plus" />}
          onClick={props.tabs.onAdd}
        />
      </div>
    ) : null}
    <span className="sp" />
    {props.extra ? <div className="sw-extra">{props.extra}</div> : null}
    {props.actions}
  </header>
);

export function SearchWindow(props: {
  K: App;
  value: SearchValue;
  mode: "draft" | "saved";
  onSave: (v: SearchValue) => void;
  onRun?: (v: SearchValue) => void;
  onClose: () => void;
  title?: string;
  sub?: ReactNode;
  tabs?: Tabs;
  head?: ReactNode;
  /** quiet lines under the part a way shows: what was filled by a sample answer */
  foot?: ReactNode;
  /** the way it opens on; a saved search opens on the way it was made with */
  way?: Way;
  /** draft only: the job's text, offered to the way Description */
  jobText?: string;
}) {
  const X = data(props.K);
  const copy = useMemo(() => {
    prep(X);
    return copyOf(X.groupsGen || X.groups, props.value);
  }, [X, props.value]);
  const [, setTick] = useState(0),
    [src, setSrc] = useState(() => new Set(props.value.sources)),
    [way, setWay] = useState<Way>(props.way ?? "manual"),
    [said, setSaid] = useState<Said>(() => ({ say: props.value.say ?? "", brief: props.value.brief ?? null })),
    fromText = useRef({ added: new Map<string, string[]>(), refused: new Set<string>() }),
    [sample, setSample] = useState(false);
  /** a word typed fills the fields it names and a word taken out leaves them again; what was changed by hand stays (change.ts) */
  const type = (next: Said) => {
    setSaid(next);
    const words = [next.say.trim(), next.brief?.text.trim()].filter(Boolean).join("\n\n"),
      read = words ? readOf(X, words, null, "box").fields : {};
    putValue(copy, typedOn(searchValue(copy, src), read, fromText.current.added, fromText.current.refused));
  };
  const redraw = () => setTick(n => n + 1);
  /* the field editors read and change this copy, never the app's own fields */
  own.groups = copy;
  own.changed = redraw;
  useLayoutEffect(
    () => () => {
      own.groups = own.changed = null;
    },
    []
  );
  const K: App = Object.assign(Object.create(props.K), { redraw }),
    value = () => ({ ...searchValue(copy, src), ...said }),
    empty = !copy.some(g => g.inc.length || g.exc.length || g.range) || !src.size,
    done = (give: (v: SearchValue) => void) => () => {
      give(value());
      props.onClose();
    };
  /** a way's answer becomes the fields, shown at once */
  const fill = (fields: SearchValue["fields"], canned = false) => {
    setSample(canned);
    putValue(copy, { fields, sources: [...src] });
    fromText.current = { added: new Map(), refused: new Set() };
    setWay("manual");
  };
  const sheet = (
    <Sheet
      K={K}
      groups={copy}
      sources={{
        on: src,
        press: id => {
          const next = new Set(src);
          if (!next.delete(id)) next.add(id);
          setSrc(next);
        }
      }}
    />
  );
  const foot = (
    <Foot
      K={K}
      groups={copy}
      apply={v => {
        putValue(copy, { ...v, sources: [...src] });
        redraw();
      }}
    />
  );
  return (
    <Frame
      title={props.title ?? "Search criteria"}
      sub={props.sub}
      tabs={props.tabs}
      onClose={props.onClose}
      extra={props.head}
      actions={
        <>
          {props.mode === "draft" ? (
            <Button size="sm" variant="primary" label="Done" data-s-done="" onClick={done(props.onSave)} />
          ) : (
            <>
              <Cancel onClick={props.onClose} />
              <Button size="sm" variant="secondary" label="Save" data-s-save="" onClick={done(props.onSave)} />
              {props.onRun ? (
                <Button
                  size="sm"
                  variant="primary"
                  label="Save and run"
                  icon={<Icon name="play" />}
                  isDisabled={empty}
                  data-s-run=""
                  onClick={done(v => {
                    props.onSave(v);
                    props.onRun?.(v);
                  })}
                />
              ) : null}
            </>
          )}
        </>
      }
    >
      <Pane
        main={
          <>
            <Ways way={way} of={["manual", "say", "similar", "boolean"]} pick={setWay} />
            {way === "manual" && sample ? <Html html={AiSampleLine.html(true)} /> : null}
            {way === "manual" ? sheet : null}
            {way === "manual" ? foot : null}
            {way === "say" ? (
              <Describe
                K={K}
                fill={fill}
                jobText={props.jobText}
                said={said}
                keep={type}
                under={<Understood K={K} groups={copy} changed={redraw} />}
              />
            ) : null}
            {way === "similar" ? <LikePeople K={K} fill={fill} /> : null}
            {way === "boolean" ? <Expression groups={copy} changed={redraw} /> : null}
            {props.foot ? <div className="sw-said">{props.foot}</div> : null}
          </>
        }
        side={<Counted K={K} groups={copy} sources={src} />}
      />
    </Frame>
  );
}
