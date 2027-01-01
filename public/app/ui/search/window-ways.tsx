/* The ways of a draft (window.tsx) besides the fields: a description, similar people, a Boolean. Each one fills the draft's fields and
   nothing runs; the Boolean keeps its expression in the keywords. */

import { Button } from "@astryxdesign/core/Button";
import { Token } from "@astryxdesign/core/Token";
import { type ReactNode, useEffect, useRef, useState } from "react";
import type { App, SearchField } from "../../../../src/screen-types.ts";
import { Icon } from "../../_kit/react/kit.tsx";
import { parseB, setExpr } from "./lists.ts";
import { readFields } from "./read-fields.ts";
import { spFields, spS, spSaveUse } from "./similar.ts";
import { Similar } from "./similar.tsx";
import { DR, data } from "./state.ts";
import { ReadsAs } from "./texts.tsx";
import { type Brief, putValue } from "./values.ts";
import { isText, TEXT_FILES } from "./visit.ts";

/** what a way found takes the place of what the fields held */
type Fill = (fields: { [fieldId: string]: { inc: string[]; exc: string[] } }, sample?: boolean) => void;

export type Said = { say: string; brief: Brief | null };

export function Describe(props: {
  K: App;
  fill: Fill;
  jobText?: string;
  said: Said;
  keep: (said: Said) => void;
  /** what stands under the sentence: the fields it fills */
  under: ReactNode;
}) {
  const { K, fill, jobText, said, keep, under } = props,
    [state, setState] = useState<"" | "reading" | "nothing">(""),
    file = useRef<HTMLInputElement>(null),
    live = useRef(true),
    words = [said.say.trim(), said.brief?.text.trim()].filter(Boolean).join("\n\n");
  useEffect(
    () => () => {
      live.current = false;
    },
    []
  );
  const say = (text: string) => {
    keep({ ...said, say: text });
    setState("");
  };
  const read = async () => {
    setState("reading");
    const { fields, sample } = await readFields(data(K), words);
    if (!live.current) return;
    if (!Object.keys(fields).length) return setState("nothing");
    setState("");
    fill(fields, sample);
  };
  return (
    <div className="sw-read">
      <textarea
        rows={4}
        aria-label="Who do you look for"
        placeholder="Write it as you would say it to a colleague, or paste a job description"
        value={said.say}
        data-s-sq=""
        onChange={e => say(e.target.value)}
      />
      <div className="sw-row">
        {jobText ? <Button size="sm" variant="ghost" label="Use the job text" onClick={() => say(jobText)} /> : null}
        {said.brief ? (
          <>
            <Token
              size="sm"
              label={said.brief.name}
              icon={<Icon name="paperclip" size={12} />}
              onRemove={() => keep({ ...said, brief: null })}
            />
            {said.brief.text ? null : <small>Not read: only text files are read today.</small>}
          </>
        ) : (
          <Button
            size="sm"
            variant="ghost"
            label="Attach a client brief"
            icon={<Icon name="paperclip" />}
            data-s-sbrief=""
            onClick={() => file.current?.click()}
          />
        )}
        <input
          ref={file}
          type="file"
          hidden
          accept={TEXT_FILES}
          onChange={async e => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            const text = isText(f) ? (await f.text().catch(() => "")).slice(0, 6000) : "";
            if (live.current) keep({ ...said, brief: { name: f.name.slice(0, 120), text } });
          }}
        />
        <span className="sp" />
        {state === "nothing" ? <small>No field found. Name a job title, a place or a language.</small> : null}
        <Button
          size="sm"
          variant="secondary"
          label="Read with AI"
          isLoading={state === "reading"}
          isDisabled={!words}
          data-s-read-fill=""
          onClick={read}
        />
      </div>
      {under}
    </div>
  );
}

export function LikePeople({ K, fill }: { K: App; fill: Fill }) {
  /* the settings are a new need's own, not those of a need that was open before */
  const [was] = useState(() => {
    const had = DR.for;
    DR.for = "new";
    return had;
  });
  useEffect(
    () => () => {
      DR.for = was;
    },
    [was]
  );
  const s = spS(K);
  return (
    <>
      <Similar K={K} />
      <div className="sw-row">
        <span className="sp" />
        <Button
          size="sm"
          variant="secondary"
          label="Read with AI"
          isDisabled={!s.seeds.length}
          data-s-like-fill=""
          onClick={() => fill(spFields(data(K), spSaveUse(K, s)))}
        />
      </div>
    </>
  );
}

export function Expression({ groups, changed }: { groups: SearchField[]; changed: () => void }) {
  const key = groups.find(g => g.id === "key"),
    [text, setText] = useState(key?.expr ?? "");
  return (
    <div className="sw-read">
      <textarea
        rows={6}
        spellCheck={false}
        aria-label="Expression"
        placeholder='("contract manager" OR "claim manager") AND FIDIC'
        value={text}
        data-s-bool=""
        onChange={e => {
          const v = e.target.value;
          setText(v);
          if (!key) return;
          setExpr(key, v);
          const asked = parseB(v).filter(x => !x.not);
          key.groups = asked.length ? asked.map(x => x.terms).slice(0, 8) : undefined;
          if (!v.trim()) putValue([key], { fields: {}, sources: [] });
          changed();
        }}
      />
      <ReadsAs text={text} />
    </div>
  );
}
