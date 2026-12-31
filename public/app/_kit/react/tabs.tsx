/* Tabs with a line that slides to the chosen one, and the segmented choice with a white pill that slides. The arrows of the
   keyboard move between the choices; a choice takes a click or Enter. */
import "./parts.css";
import { Hit } from "./button.tsx";
import { useLayoutEffect, useRef, type KeyboardEvent } from "react";

export type Choice<T extends string> = {
  id: T;
  label: string;
  count?: number;
  /** what a test or an older screen finds it by */
  hooks?: { [hook: `data-${string}`]: string };
};

/** where the words of a button start and how far they run: from its first letter to the last of its number */
function words(on: HTMLElement) {
  const texts: Node[] = [],
    walk = document.createTreeWalker(on, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) if (walk.currentNode.textContent?.trim()) texts.push(walk.currentNode);
  const last = texts.at(-1);
  if (!last) return { left: 0, width: on.offsetWidth };
  const range = document.createRange();
  range.setStart(texts[0], 0);
  range.setEnd(last, last.textContent?.length ?? 0);
  const said = range.getBoundingClientRect();
  return { left: said.left - on.getBoundingClientRect().left, width: said.width };
}

/** Lays the marker under the words of the chosen tab, or behind the whole chosen choice; the first placing does not move. */
function useMarker(chosen: string, under = false) {
  const box = useRef<HTMLDivElement>(null),
    mark = useRef<HTMLSpanElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the marker moves when the choice does
  useLayoutEffect(() => {
    const place = () => {
      const on = box.current?.querySelector<HTMLElement>('[aria-selected="true"],[aria-checked="true"]'),
        m = mark.current;
      if (!m) return;
      const run = on && under ? words(on) : { left: 0, width: on?.offsetWidth ?? 0 };
      m.style.width = `${run.width}px`;
      if (on) m.style.transform = `translateX(${on.offsetLeft + run.left}px)`;
    };
    place();
    const frame = requestAnimationFrame(() => mark.current?.classList.add("ready"));
    const seen = new ResizeObserver(place);
    /* the letters take their place when the face has loaded */
    void document.fonts?.ready.then(place);
    if (box.current) seen.observe(box.current);
    return () => {
      cancelAnimationFrame(frame);
      seen.disconnect();
    };
  }, [chosen, under]);
  return { box, mark };
}

function step<T extends string>(e: KeyboardEvent, all: Choice<T>[], at: T, to: (id: T) => void) {
  const by = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
  if (!by) return;
  e.preventDefault();
  const i = (all.findIndex(c => c.id === at) + by + all.length) % all.length;
  to(all[i].id);
  e.currentTarget.parentElement?.querySelectorAll("button")[i]?.focus();
}

export function Tabs<T extends string>(props: {
  label: string;
  items: Choice<T>[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  const { box, mark } = useMarker(props.value, true);
  return (
    <div ref={box} role="tablist" aria-label={props.label} className={`ms-tabs ${props.className ?? ""}`}>
      {props.items.map(c => (
        <Hit
          key={c.id}
          label={c.count === undefined ? c.label : `${c.label} ${c.count}`}
          role="tab"
          aria-selected={c.id === props.value}
          tabIndex={c.id === props.value ? 0 : -1}
          onClick={() => props.onChange(c.id)}
          onKeyDown={e => step(e, props.items, props.value, props.onChange)}
          {...c.hooks}
        >
          {c.label}
          {c.count === undefined ? null : <b className="num">{c.count}</b>}
        </Hit>
      ))}
      <span ref={mark} className="ms-line" aria-hidden="true" />
    </div>
  );
}

export function Segment<T extends string>(props: {
  label: string;
  items: Choice<T>[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
}) {
  const { box, mark } = useMarker(props.value);
  return (
    <div ref={box} role="radiogroup" aria-label={props.label} className={`ms-seg ${props.className ?? ""}`}>
      <span ref={mark} className="ms-pill" aria-hidden="true" />
      {props.items.map(c => (
        <Hit
          key={c.id}
          label={c.count === undefined ? c.label : `${c.label} ${c.count}`}
          role="radio"
          aria-checked={c.id === props.value}
          tabIndex={c.id === props.value ? 0 : -1}
          onClick={() => props.onChange(c.id)}
          onKeyDown={e => step(e, props.items, props.value, props.onChange)}
          {...c.hooks}
        >
          {c.label}
          {c.count === undefined ? null : <b className="num">{c.count}</b>}
        </Hit>
      ))}
    </div>
  );
}
