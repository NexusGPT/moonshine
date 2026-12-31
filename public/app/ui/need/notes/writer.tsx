/* The one writer of every note and task: a text field where "@" opens the list of people at the caret. The words are drawn behind the
   field, so that a whole name has its own ground while it is written; one Backspace takes a whole name. */
import {
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState
} from "react";
import { Hit } from "../../../_kit/react/button.tsx";
import { Face } from "../../../_kit/react/kit.tsx";
import { place } from "../../../_kit/react/place.ts";
import { asking, matching, mentionBefore } from "./text.ts";

export type Mentionable = {
  name: string;
  said: string;
  group: "Team" | "People in this need";
  initials: string;
  id?: string;
};

/** what the button "Mention" asks of the writer */
export type WriterHandle = { mention(): void; focus(): void };

const PER = { Team: 4, "People in this need": 3 } as const;

/** the lines of the list: the team first, then the people of the need, a few of each, more of them once letters are typed */
function lines(people: Mentionable[], q: string) {
  const found = matching(people, q),
    more = q ? 2 : 0,
    shown = (["Team", "People in this need"] as const).flatMap(g =>
      found.filter(p => p.group === g).slice(0, PER[g] + more)
    );
  return { shown, left: found.length - shown.length };
}

/** the text behind the field: a whole name is marked, the caret's "@" holds a point the list stands by */
function behind(text: string, names: string[], at: number): ReactNode[] {
  const out: ReactNode[] = [];
  const hits = names
    .flatMap(n => {
      const found: [number, number][] = [];
      for (let i = text.indexOf(`@${n}`); i >= 0; i = text.indexOf(`@${n}`, i + 1)) found.push([i, i + n.length + 1]);
      return found;
    })
    .sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  let from = 0;
  const plain = (to: number) => {
    if (at >= from && at < to) out.push(text.slice(from, at), <i key="caret" data-nt-caret="" />, text.slice(at, to));
    else out.push(text.slice(from, to));
  };
  for (const [a, b] of hits) {
    if (a < from) continue;
    plain(a);
    out.push(<mark key={a}>{text.slice(a, b)}</mark>);
    from = b;
  }
  plain(text.length);
  out.push("\u200b");
  return out;
}

export function Writer(props: {
  value: string;
  onChange: (v: string) => void;
  people: Mentionable[];
  label: string;
  placeholder: string;
  onDone: () => void;
  onCancel?: () => void;
  autoFocus?: boolean;
  handle?: Ref<WriterHandle>;
  hooks?: { [hook: `data-${string}`]: string };
}) {
  const field = useRef<HTMLTextAreaElement>(null),
    back = useRef<HTMLPreElement>(null),
    list = useRef<HTMLDivElement>(null),
    want = useRef<number | null>(null),
    [ask, setAsk] = useState<{ at: number; q: string } | null>(null),
    [sel, setSel] = useState(0),
    /* the "@" whose list was closed with Escape: it stays closed */
    shut = useRef(-1),
    names = props.people.map(p => p.name),
    open = ask ? lines(props.people, ask.q) : null,
    at = Math.min(sel, Math.max(0, (open?.shown.length ?? 0) - 1));

  const read = () => {
    const t = field.current;
    if (!t) return;
    const a = t.selectionStart === t.selectionEnd ? asking(t.value, t.selectionStart, names) : null;
    if (!a || a.at !== shut.current) shut.current = -1;
    const next = a && a.at !== shut.current ? a : null;
    setAsk(was => (was?.at === next?.at && was?.q === next?.q ? was : next));
    if (next?.q !== ask?.q) setSel(0);
  };
  /* the caret goes where a mention ended, once React has written the new text */
  useLayoutEffect(() => {
    if (want.current == null || !field.current) return;
    field.current.focus();
    field.current.setSelectionRange(want.current, want.current);
    want.current = null;
    read();
  });
  useLayoutEffect(() => {
    const box = list.current,
      caret = back.current?.querySelector("[data-nt-caret]");
    if (!box || !caret) return;
    if (!box.matches(":popover-open")) box.showPopover();
    const p = place(
      caret.getBoundingClientRect(),
      { width: box.offsetWidth, height: box.scrollHeight },
      { width: innerWidth, height: innerHeight }
    );
    box.style.left = `${p.left}px`;
    box.style.top = `${p.top}px`;
    box.style.maxHeight = `${p.maxHeight}px`;
  });

  useLayoutEffect(() => {
    const t = field.current;
    if (!props.autoFocus || !t) return;
    t.focus();
    t.setSelectionRange(t.value.length, t.value.length);
  }, [props.autoFocus]);

  const put = (from: number, to: number, words: string) => {
    want.current = from + words.length;
    props.onChange(props.value.slice(0, from) + words + props.value.slice(to));
  };
  const pick = (i: number) => {
    const t = field.current,
      who = open?.shown[i];
    if (!t || !ask || !who) return;
    const end = t.selectionStart;
    setAsk(null);
    put(ask.at, end, `@${who.name}${/^\s/.test(props.value.slice(end)) ? "" : " "}`);
  };
  useImperativeHandle(props.handle, () => ({
    focus: () => field.current?.focus(),
    mention() {
      const t = field.current;
      if (!t) return;
      if (ask) return setAsk(null);
      const s = t.selectionStart,
        before = props.value[s - 1];
      shut.current = -1;
      put(s, t.selectionEnd, `${before && !/\s/.test(before) ? " " : ""}@`);
    }
  }));

  const key = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const t = e.currentTarget,
      n = open?.shown.length ?? 0,
      done = e.key === "Enter" && (e.metaKey || e.ctrlKey);
    if (ask && !done) {
      if ((e.key === "ArrowDown" || e.key === "ArrowUp") && n) {
        e.preventDefault();
        return setSel((at + (e.key === "ArrowDown" ? 1 : n - 1)) % n);
      }
      if ((e.key === "Enter" || e.key === "Tab") && n) {
        e.preventDefault();
        return pick(at);
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        shut.current = ask.at;
        return setAsk(null);
      }
    }
    if (done) {
      e.preventDefault();
      return props.onDone();
    }
    if (e.key === "Escape" && props.onCancel) {
      e.preventDefault();
      e.stopPropagation();
      return props.onCancel();
    }
    if (e.key === "Backspace" && t.selectionStart === t.selectionEnd) {
      const from = mentionBefore(t.value, t.selectionStart, names);
      if (from == null) return;
      e.preventDefault();
      put(from, t.selectionStart, "");
    }
  };

  return (
    <div className="nt-field">
      <pre ref={back} aria-hidden="true">
        {behind(props.value, names, ask?.at ?? -1)}
      </pre>
      <textarea
        ref={field}
        rows={2}
        value={props.value}
        placeholder={props.placeholder}
        aria-label={props.label}
        onChange={e => props.onChange(e.target.value)}
        onSelect={read}
        onKeyUp={e => e.key !== "Escape" && read()}
        onKeyDown={key}
        onBlur={() => setAsk(null)}
        {...props.hooks}
      />
      {open ? (
        <div ref={list} popover="manual" role="listbox" aria-label="People to mention" className="nt-pop">
          {open.shown.map((p, i) => (
            <div key={p.group + p.name}>
              {p.group !== open.shown[i - 1]?.group ? <h3>{p.group}</h3> : null}
              <Hit
                label={p.name}
                role="option"
                aria-selected={i === at}
                tabIndex={-1}
                data-nt-who={p.name}
                /* the field keeps the focus */
                onPointerDown={e => e.preventDefault()}
                onPointerMove={() => setSel(i)}
                onClick={() => pick(i)}
              >
                <Face who={{ n: p.name, i: p.initials }} />
                <b className="nt-pn">{p.name}</b>
                <small className="nt-ps">{p.said}</small>
              </Hit>
            </div>
          ))}
          {open.shown.length ? (
            open.left > 0 ? (
              <p>{open.left} more, type a name</p>
            ) : null
          ) : (
            <p>No one named {ask?.q}</p>
          )}
        </div>
      ) : null}
    </div>
  );
}
