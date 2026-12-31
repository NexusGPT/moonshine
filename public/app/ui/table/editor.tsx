/* The editor over the cell it changes: a field for what is typed, a list for what is picked, a calendar, stars, files. */
import { type KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Hit } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { type FileValue, keepFile, readFile } from "../fields/store.ts";
import { fold } from "../fold.ts";
import { Chip } from "./draw.tsx";
import { dateOf, dayOf, isTyped, KIND, type Kind, type Option, read, say, sayDate, timeOf, wrong } from "./kinds.ts";
import type { TCell } from "./rules.ts";

export type Editing = {
  col: string;
  label: string;
  kind: Kind;
  free: boolean;
  options: Option[];
  /** how many lines the value goes to */
  lines: number;
  /** what they hold: the value of the first, or what all of them share */
  value: TCell;
  /** the key typed on the cell, which starts the text */
  seed?: string;
  at: DOMRect;
  /** the file of a column of files */
  file?: { held: FileValue | null; put(v: FileValue | null): void };
};
type Props = {
  e: Editing;
  /** the value for all the lines */
  set(value: TCell): void;
  /** one value of several choices added to or taken from every line */
  toggle(label: string, on: boolean): void;
  /** closes; where the cell mark goes next */
  close(move?: "down" | "up" | "right" | "left"): void;
  check?: (text: string) => string;
  /** filled with what a press outside the editor does: keep the value, or say why not */
  leave: { current: null | (() => boolean) };
};

const MONTHS = "January February March April May June July August September October November December".split(" ");

export function Editor({ e, set, toggle, close, check, leave }: Props) {
  const box = useRef<HTMLDivElement>(null),
    dated = e.kind === "date" || e.kind === "datetime",
    start = isTyped(e.kind) || dated ? say(dated ? e.kind : "text", e.value) : "",
    [text, setText] = useState(e.seed ?? start),
    [error, setError] = useState(""),
    [at, setAt] = useState(0),
    typed = isTyped(e.kind);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.showPopover();
    const r = e.at,
      w = Math.max(e.kind === "long" ? 320 : e.kind === "date" ? 264 : typed ? 200 : 244, typed ? r.width + 2 : 0),
      h = el.offsetHeight;
    el.style.width = `${w}px`;
    el.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left - 1))}px`;
    el.style.top = `${Math.max(8, Math.min(innerHeight - h - 8, typed ? r.top - 1 : r.bottom + 4))}px`;
    const field = el.querySelector<HTMLInputElement | HTMLTextAreaElement>("input,textarea");
    field?.focus({ preventScroll: true });
    if (e.seed === undefined && e.kind !== "long") field?.select();
    else field?.setSelectionRange(9999, 9999);
  }, [e, typed]);

  const refused = () => check?.(text) || wrong(e.kind, text);
  /** keeps what is typed; false when it is refused */
  function keep() {
    if (!typed && !dated) return true;
    if (text.trim() === start && e.seed === undefined) return true;
    const why = refused();
    if (why) {
      setError(why);
      return false;
    }
    const v = read(e.kind, text, e.options, e.free);
    if (v !== undefined) set(v);
    return true;
  }
  useEffect(() => {
    leave.current = keep;
    return () => {
      leave.current = null;
    };
  });

  const list = !typed && !dated && e.kind !== "file",
    q = fold(text.trim()),
    held = [e.value].flat().map(v => String(v ?? "")),
    known = [
      ...e.options,
      ...held.filter(v => v && !e.options.some(o => o.label === v)).map(v => ({ id: v, label: v }))
    ],
    found: (Option & { made?: boolean })[] = !list ? [] : known.filter(o => fold(o.label).includes(q)).slice(0, 60);
  if (list && e.free && q && !known.some(o => fold(o.label) === q))
    found.push({ id: "new", label: text.trim(), made: true });
  const on = Math.min(at, Math.max(0, found.length - 1));

  function pick(o: Option | undefined) {
    if (!o) return;
    if (e.kind === "many") {
      toggle(o.label, !held.includes(o.label));
      setText("");
      return;
    }
    set(o.label);
    close();
  }

  function onKey(ev: KeyboardEvent) {
    ev.stopPropagation();
    if (ev.key === "Escape") {
      ev.preventDefault();
      return close();
    }
    if (list && (ev.key === "ArrowDown" || ev.key === "ArrowUp")) {
      ev.preventDefault();
      setAt((on + (ev.key === "ArrowDown" ? 1 : -1) + found.length) % Math.max(1, found.length));
    } else if (ev.key === "Enter" && !(e.kind === "long" && ev.shiftKey)) {
      ev.preventDefault();
      if (list) pick(found[on]);
      else if (keep()) close(ev.shiftKey ? "up" : "down");
    } else if (ev.key === "Tab") {
      ev.preventDefault();
      if (keep()) close(ev.shiftKey ? "left" : "right");
    } else if (ev.key === "Backspace" && list && !text && e.kind === "many" && held.length)
      toggle(held[held.length - 1], false);
  }

  const field = {
    value: text,
    "aria-label": e.label,
    autoComplete: "off",
    spellCheck: false,
    placeholder: typed
      ? e.label
      : e.kind === "date"
        ? "12 January"
        : e.kind === "datetime"
          ? "12 January 14:00"
          : `Find ${e.label.toLowerCase()}`,
    onChange: (ev: { target: { value: string } }) => {
      setText(ev.target.value);
      setError("");
      setAt(0);
    },
    onKeyDown: onKey
  };
  return (
    <div ref={box} popover="manual" className={`mt-edit ${typed ? "typed" : ""}`} data-mt-edit={e.col}>
      {e.kind === "file" ? (
        <Files e={e} close={close} />
      ) : (
        <div className="mt-field">
          {typed ? null : <Icon name={dated ? "calendar" : "search"} />}
          {e.kind === "long" ? <textarea rows={6} {...field} /> : <input {...field} />}
          {e.lines > 1 ? <small>{e.lines} lines</small> : null}
        </div>
      )}
      {error ? (
        <p className="mt-wrong" role="alert">
          {error}
        </p>
      ) : null}
      {dated ? (
        <Calendar
          value={e.kind === "date" ? dateOf(text) || "" : dateOf(say("date", timeOf(text)?.slice(0, 10) ?? "")) || ""}
          pick={v => {
            /* a day picked for a date with a time keeps the hour that was there */
            const hour = /\d{1,2}:\d\d\s*$/.exec(text)?.[0] ?? "09:00";
            set(v && e.kind === "datetime" ? (timeOf(`${v} ${hour}`) ?? "") : v);
            close();
          }}
        />
      ) : null}
      {list ? (
        <div className="mt-opts" role="listbox" aria-label={e.label}>
          {found.map((o, i) => (
            <Hit
              label={o.label}
              key={o.id}
              role="option"
              aria-selected={held.includes(o.label)}
              className={i === on ? "at" : ""}
              onClick={() => pick(o)}
              onPointerMove={() => setAt(i)}
              data-mt-opt={o.label}
            >
              {e.kind === "many" && !o.made ? (
                <span className={`mt-box ${held.includes(o.label) ? "on" : ""}`}>
                  <Icon name="check" size={11} />
                </span>
              ) : null}
              {o.made ? (
                <span>
                  <Icon name="plus" /> Add <b>{o.label}</b>
                </span>
              ) : e.kind === "one" || e.kind === "many" ? (
                <Chip label={o.label} tone={o.tone ?? known.indexOf(o)} />
              ) : (
                <span>
                  {o.label}
                  {o.sub ? <small>{o.sub}</small> : null}
                </span>
              )}
              {e.kind !== "many" && held.includes(o.label) ? <Icon name="check" /> : null}
            </Hit>
          ))}
          {found.length ? null : <p>Nothing found in {KIND[e.kind].name.toLowerCase()}</p>}
        </div>
      ) : null}
    </div>
  );
}

const MOST = 2_000_000;

/** the file of the cell: open it, take it away, or put another one in its place */
function Files({ e, close }: { e: Editing; close(): void }) {
  const [why, setWhy] = useState(""),
    held = e.file?.held ?? null;
  async function open(v: FileValue) {
    const content = await readFile(v);
    if (!content) return setWhy("The file is not kept here");
    const a = document.createElement("a");
    a.href = content;
    a.download = v.name;
    a.click();
  }
  function take(file: File | undefined) {
    if (!file) return;
    if (file.size > MOST) return setWhy("A file of 2 MB at most");
    const reader = new FileReader();
    reader.onload = () => {
      e.file?.put(keepFile(file, String(reader.result)));
      close();
    };
    reader.onerror = () => setWhy("The file could not be read");
    reader.readAsDataURL(file);
  }
  return (
    <div className="mt-menu">
      {held ? (
        <div className="mt-cl">
          <Icon name="file-text" />
          <Hit label={held.name} onClick={() => open(held)} />
          <Hit
            label="Remove the file"
            data-mt-unfile=""
            onClick={() => {
              e.file?.put(null);
              close();
            }}
          >
            <Icon name="x" />
          </Hit>
        </div>
      ) : null}
      <label className="ms-mi">
        <Icon name="plus" />
        <span>{held ? "Another file" : "Add a file"}</span>
        <input type="file" hidden data-mt-file="" onChange={ev => take(ev.target.files?.[0])} />
      </label>
      {why ? (
        <p className="mt-wrong" role="alert">
          {why}
        </p>
      ) : null}
    </div>
  );
}

function Calendar({ value, pick }: { value: string; pick(v: string): void }) {
  const from = value ? new Date(`${value}T00:00`) : new Date(),
    [shown, setShown] = useState({ y: from.getFullYear(), m: from.getMonth(), of: value });
  if (value && shown.of !== value) setShown({ y: from.getFullYear(), m: from.getMonth(), of: value });
  const first = new Date(shown.y, shown.m, 1),
    lead = (first.getDay() + 6) % 7,
    today = dayOf(new Date()),
    turn = (by: number) => {
      const d = new Date(shown.y, shown.m + by, 1);
      setShown({ y: d.getFullYear(), m: d.getMonth(), of: value });
    },
    soon = (n: number) => {
      const d = new Date();
      return dayOf(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
    };
  return (
    <div className="mt-cal">
      <header>
        <b>
          {MONTHS[shown.m]} {shown.y}
        </b>
        <Hit label="Month before" onClick={() => turn(-1)}>
          <Icon name="chevron-left" />
        </Hit>
        <Hit label="Next month" onClick={() => turn(1)}>
          <Icon name="chevron-right" />
        </Hit>
      </header>
      <div>
        {["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map(d => (
          <small key={d}>{d}</small>
        ))}
        {Array.from({ length: 42 }, (_, i) => {
          const d = new Date(shown.y, shown.m, i - lead + 1),
            iso = dayOf(d);
          return (
            <Hit
              key={iso}
              data-mt-day={iso}
              label={sayDate(iso)}
              className={`${d.getMonth() === shown.m ? "" : "out"} ${iso === value ? "on" : ""} ${iso === today ? "now" : ""}`}
              onClick={() => pick(iso)}
            >
              {d.getDate()}
            </Hit>
          );
        })}
      </div>
      <footer>
        <Hit label="Today" onClick={() => pick(soon(0))}>
          Today
        </Hit>
        <Hit label="Tomorrow" onClick={() => pick(soon(1))}>
          Tomorrow
        </Hit>
        <Hit label="In a week" onClick={() => pick(soon(7))}>
          In a week
        </Hit>
        <Hit label="No date" onClick={() => pick("")}>
          No date
        </Hit>
      </footer>
    </div>
  );
}
