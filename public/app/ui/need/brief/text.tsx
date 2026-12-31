/* The job in words, under the facts: written where it stands. The words this computer finds in it are underlined. An empty text can be
   filled from a request of the CRM or from a file. */
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { Button } from "../../../_kit/react/button.tsx";
import { Choose } from "../../../_kit/react/choose.tsx";
import { documentId, persist, staleHeard } from "../../need-doc/store.ts";
import { setText, textOf, typeText } from "../../need-doc/text.ts";
import { marks } from "../../newneed/text.ts";
import { O01NEEDPAGE as P } from "../../screen-need.ts";
import type { PartOf } from "../parts.tsx";
import { load, rows, takeRequest } from "../requests.ts";
import { rangeOf, readLines, writeLines } from "./editor.ts";
import { fillFrom } from "./from-file.ts";

const FOUND = "nd-found";

export function Words({ K, n, shut }: PartOf & { shut: boolean }) {
  const X = P.data(K),
    box = useRef<HTMLDivElement>(null),
    file = useRef<HTMLInputElement>(null),
    [value, setValue] = useState(() => textOf(n)),
    [old, setOld] = useState(false),
    [, redraw] = useReducer((x: number) => x + 1, 0),
    [from, setFrom] = useState<HTMLElement | null>(null),
    empty = !value && !shut;
  /* the box holds its own lines: they are written again only when the words come from elsewhere */
  const show = (text: string) => {
    if (box.current) writeLines(box.current, text);
    setValue(text);
  };
  useLayoutEffect(() => {
    if (box.current) writeLines(box.current, textOf(n));
  }, [n]);
  useEffect(() => {
    if (empty && !n.boId) void load(X, redraw);
  }, [empty, X, n]);
  const open = empty && !n.boId ? rows(X, n) : [];
  /* kept with every key (need-doc/text.ts): nothing here waits; leaving the box only sends it sooner */
  const type = (text: string) => {
    setValue(text);
    typeText(X, n, text);
  };
  useEffect(() => {
    const id = documentId(n),
      told = (of: unknown) => {
        if (of !== id) return;
        if (box.current) writeLines(box.current, textOf(n));
        setValue(textOf(n));
        setOld(true);
      };
    staleHeard.add(told);
    return () => void staleHeard.delete(told);
  }, [n]);
  /* underlined with no element of their own, so nothing moves under the caret */
  useEffect(() => {
    const el = box.current;
    if (!el || typeof Highlight === "undefined") return;
    const found = marks(X, value)
      .map(m => rangeOf(el, m.from, m.to))
      .filter(r => !!r);
    CSS.highlights.set(FOUND, new Highlight(...found));
    return () => void CSS.highlights.delete(FOUND);
  }, [X, value]);
  return (
    <section className="nn-job">
      {old ? (
        <p className="nd-br-old" role="status" data-s-old="">
          Your copy is old: another tab saved this document first. Its text is shown.
        </p>
      ) : null}
      {/* biome-ignore lint/a11y/useSemanticElements: a textarea cannot give an empty line a smaller height than a written one */}
      {/* biome-ignore lint/a11y/useFocusableInteractive: an editable element takes the focus by itself */}
      <div
        ref={box}
        className="nd-br-text"
        role="textbox"
        aria-multiline="true"
        aria-label="Job description"
        aria-readonly={shut}
        contentEditable={!shut}
        suppressContentEditableWarning
        spellCheck={false}
        data-empty={value ? undefined : shut ? "No job description" : "Describe the job"}
        data-s-jd=""
        onInput={e => type(readLines(e.currentTarget))}
        onBlur={() => void persist(documentId(n))}
        onPaste={e => {
          e.preventDefault();
          document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
        }}
      />
      {empty ? (
        <div className="nn-starts">
          {open.length ? (
            <Button
              kind="quiet"
              small
              icon="database"
              label="A request"
              data-s-tab-crm=""
              onClick={e => setFrom(e.currentTarget)}
            />
          ) : null}
          <Button
            kind="quiet"
            small
            icon="file-up"
            label="A file"
            data-s-from-file=""
            onClick={() => file.current?.click()}
          />
          <input
            ref={file}
            type="file"
            hidden
            accept=".txt,.md,.text,.pdf,.docx"
            onChange={async e => {
              const picked = e.target.files?.[0];
              e.target.value = "";
              if (!picked) return;
              const done = await fillFrom(
                picked,
                () => textOf(n),
                text => {
                  setText(X, n, text);
                  show(text);
                }
              );
              if (done === "unread") K.toast(`${picked.name}: only text, PDF and Word files are read`);
              if (done === "kept") K.toast("Your text was kept");
            }}
          />
        </div>
      ) : null}
      {from ? (
        <Choose
          by={from}
          label="An open request of the CRM"
          options={open.map((r, i) => ({ id: String(i), label: r.t || "Untitled request", sub: r.c || undefined }))}
          chosen={[]}
          onChange={([i]) => {
            const r = open[Number(i)];
            const filled = () => {
              /* the box is written again only when the words changed elsewhere: the caret stays where a person types */
              if (box.current && readLines(box.current).trim() !== textOf(n)) show(textOf(n));
              P.again(K);
            };
            if (r) void takeRequest(K, X, n, r, filled).then(filled);
            filled();
          }}
          onClose={() => setFrom(null)}
        />
      ) : null}
    </section>
  );
}
