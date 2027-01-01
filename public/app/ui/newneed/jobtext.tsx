/* The job in words, under the facts of the need: written by hand or taken from a request, a past need, a file or an example. What this
   computer finds in it is marked as it is typed. */
import { noAnswer } from "../on-site.ts";
import "../say/index.ts";
import { useRef, useState } from "react";
import type { Needs } from "../../../../src/screen-types.ts";
import { Button } from "../../_kit/react/button.tsx";
import { Choose } from "../../_kit/react/choose.tsx";
import { Html, Icon } from "../../_kit/react/kit.tsx";
import { AiSampleLine } from "../ai-sample-line.ts";
import { SaidLine } from "../missing.tsx";
import { nothingConnected } from "../not-connected.ts";
import { plural } from "../words.ts";
import { pickReady, putPast, READY, reading, swapSpare, takeFile, type } from "./copy.ts";
import { unfill } from "./from-text.ts";
import { RequestText } from "./parts.tsx";
import { read } from "./read.ts";
import { again, draw, S, set } from "./state.ts";
import { found, marks, wordsIn } from "./text.ts";
import type { Filled } from "./types.ts";

/** the text over its marks, both in one cell, so the box grows with it */
function Words({ X }: { X: Needs }) {
  const text = S.jd,
    parts = [];
  let at = 0;
  for (const m of marks(X, text)) {
    parts.push(
      text.slice(at, m.from),
      <mark key={m.from} data-f={m.field}>
        {text.slice(m.from, m.to)}
      </mark>
    );
    at = m.to;
  }
  return (
    <div className="nn-text">
      <div data-s-hl="" aria-hidden="true">
        {parts}
        {text.slice(at)}
        {/* a last empty line has a height of its own */}
        {"\u200b"}
      </div>
      <textarea
        aria-label="Job description"
        spellCheck={false}
        placeholder="Describe the job"
        value={text}
        onChange={e => {
          S.offer = null;
          type(X, e.target.value);
        }}
        data-s-jd=""
      />
    </div>
  );
}

/** the ways in for an empty page */
function Starts({ X, onRequest }: { X: Needs; onRequest: () => void }) {
  const file = useRef<HTMLInputElement>(null),
    [open, setOpen] = useState<{ which: "past" | "ready"; by: HTMLElement } | null>(null),
    past = X.needs.filter(n => n?.jobText);
  return (
    <div className="nn-starts">
      <Button icon="database" label="A request" data-s-tab="crm" onClick={onRequest} />
      {past.length ? (
        <Button
          icon="history"
          label="A past need"
          data-s-tab="past"
          onClick={e => setOpen({ which: "past", by: e.currentTarget })}
        />
      ) : null}
      <Button icon="file-up" label="A file" data-s-tab="upload" onClick={() => file.current?.click()} />
      <Button
        icon="sparkles"
        label="An example"
        data-s-tab="ready"
        onClick={e => setOpen({ which: "ready", by: e.currentTarget })}
      />
      <input
        ref={file}
        type="file"
        hidden
        accept=".txt,.md,.text,.pdf,.docx"
        data-s-upload=""
        onChange={e => {
          const f = e.target.files?.[0];
          if (f) takeFile(X, f);
          e.target.value = "";
        }}
      />
      {open?.which === "past" ? (
        <Choose
          by={open.by}
          label="A past need"
          options={past.map(n => ({ id: String(n.i), label: n.need, sub: n.client }))}
          chosen={[]}
          onChange={([id]) => {
            const n = past.find(x => String(x.i) === id);
            if (n?.jobText) putPast(X, n.jobText, n.need);
          }}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {open?.which === "ready" ? (
        <Choose
          by={open.by}
          label="Example job descriptions, invented"
          options={READY.map(r => ({ id: r.id, label: r.title }))}
          chosen={S.tpl ? [S.tpl] : []}
          onChange={([id]) => pickReady(X, id)}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </div>
  );
}

/** under the text: what was found in it, then one quiet line with the count, how the reading stands and the one action */
const NAMES: [Filled, string][] = [
  ["place", "Place"],
  ["contract", "Contract"],
  ["onsite", "On site"],
  ["salary", "Salary"]
];
/** the facts the text filled, each with its way back */
function FilledFacts() {
  const filled = NAMES.filter(([id]) => S.fromText[id]);
  if (!filled.length) return null;
  return (
    <div className="nn-row" data-s-filledfacts="">
      <small>Filled from the text</small>
      {filled.map(([id, name]) => (
        <span key={id} className="nn-found">
          {name}: {id === "place" ? S.place : S.facts[id]}
          <Button
            kind="icon"
            small
            icon="x"
            label={`Undo ${name}`}
            data-s-unfill={id}
            onClick={() => {
              unfill(id);
              again();
            }}
          />
        </span>
      ))}
    </div>
  );
}
/** the button ends in something that shows: the page changes, or it says that it did not */
const onPage = () =>
  JSON.stringify([S.title, S.place, S.facts, S.ac.map(c => c.name), S.calls.map(c => c.name), S.srch]);
async function readAsked() {
  S.nothingNew = false;
  const before = onPage();
  await read();
  if (before === onPage() && !Object.values(S.fromText).some(Boolean)) set({ nothingNew: true });
}

function Read({ X }: { X: Needs }) {
  const noAi = X.real ? nothingConnected("ai-steps") : null;
  if (!S.jd.trim()) return noAi ? <SaidLine said={noAi} /> : null;
  const all = found(X, S.jd)
    .map(f => ({ ...f, has: S.fpres?.[f.id] ?? f.values.length > 0 }))
    .filter(f => f.has);
  return (
    <>
      {all.length ? (
        <div className="nn-row" data-s-found="">
          {all.map(f => (
            <span key={f.id} className="nn-found" data-hf={f.id} data-tip={f.label}>
              <Icon name={f.icon} size={12} />
              {f.values.join(", ") || f.label}
            </span>
          ))}
        </div>
      ) : null}
      <FilledFacts />
      <div className="nn-under">
        <small data-s-words="">{plural(wordsIn(S.jd), "word")}</small>
        {noAi ? (
          <SaidLine said={noAi} />
        ) : (
          <>
            <small data-s-said="">
              {S.ai === "fail"
                ? noAnswer("AI unavailable. Fill the criteria by hand.")
                : S.ai !== "ok"
                  ? "Not read yet"
                  : S.aiSample
                    ? "Read"
                    : "Job description read"}
            </small>
            {S.ai === "ok" && S.aiSample ? <Html html={AiSampleLine.html(true)} className="nn-sample" /> : null}
            {S.nothingNew ? <small data-s-nothing="">Nothing new found in the text</small> : null}
            <Button
              kind="quiet"
              small
              icon="sparkles"
              label={S.reading ? "Reading the text" : "Read the text"}
              data-say="newneed:read"
              isLoading={S.reading}
              data-s-read=""
              onClick={readAsked}
            />
          </>
        )}
      </div>
    </>
  );
}

export function JobText({ X, onRequest }: { X: Needs; onRequest: () => void }) {
  return (
    <section className="nn-job">
      {S.spare ? (
        <div className="nn-line">
          <span>
            {S.spare.crm ? "The CRM has a text of this request. Yours was kept." : "The text you typed before is kept."}
          </span>
          <Button
            small
            label={S.spare.crm ? "Use the CRM's text" : "Put it back"}
            data-s-spare=""
            onClick={swapSpare}
          />
        </div>
      ) : null}
      {S.file && !S.file.text ? (
        <div className="nn-line" data-s-nofile="">
          <span>
            <b>{S.file.name}</b> was not read: it is no text, PDF or Word file with words in it. Paste its text.
          </span>
          <Button
            kind="quiet"
            small
            label="Remove"
            onClick={() => {
              S.file = false;
              draw();
            }}
          />
        </div>
      ) : null}
      {reading.busy || reading.err ? <RequestText X={X} /> : null}
      <Words X={X} />
      {S.jd ? null : <Starts X={X} onRequest={onRequest} />}
      <Read X={X} />
    </section>
  );
}
