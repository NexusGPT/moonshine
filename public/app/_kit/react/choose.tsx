/* A search list in a popup: one choice (it closes) or many (it stays, each line ticked). A line may carry a picture. */
import "./parts.css";
import { useState, type ReactNode } from "react";
import { fold } from "../../ui/fold.ts";
import { Hit } from "./button.tsx";
import { Icon } from "./kit.tsx";
import { arrows, Popup } from "./popup.tsx";

export type Option = { id: string; label: string; sub?: string; picture?: ReactNode };

export function Choose(props: {
  by: HTMLElement | null;
  label: string;
  options: Option[];
  chosen: string[];
  many?: boolean;
  /** what Enter adds when nothing matches */
  onNew?: (text: string) => void;
  onChange: (ids: string[]) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(""),
    q = fold(text.trim()),
    found = q ? props.options.filter(o => fold(`${o.label} ${o.sub ?? ""}`).includes(q)) : props.options;
  const take = (id: string) => {
    if (!props.many) {
      props.onChange([id]);
      props.by?.focus({ preventScroll: true });
      return props.onClose();
    }
    props.onChange(props.chosen.includes(id) ? props.chosen.filter(x => x !== id) : [...props.chosen, id]);
  };
  return (
    <Popup
      by={props.by}
      label={props.label}
      className="ms-choose"
      onClose={props.onClose}
      onKeyDown={e => arrows(e, "option")}
    >
      <input
        value={text}
        aria-label={`Search ${props.label}`}
        placeholder="Search"
        onChange={e => setText(e.target.value)}
        onKeyDown={e => {
          if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
          e.preventDefault();
          if (found[0]) take(found[0].id);
          else if (text.trim()) props.onNew?.(text.trim());
        }}
      />
      <div role="listbox" aria-label={props.label} aria-multiselectable={props.many}>
        {found.slice(0, 200).map(o => (
          <Hit
            key={o.id}
            label={o.sub ? `${o.label}, ${o.sub}` : o.label}
            role="option"
            tabIndex={-1}
            aria-selected={props.chosen.includes(o.id)}
            className="ms-mi"
            onClick={() => take(o.id)}
          >
            {o.picture}
            <span className="ms-mt">
              {o.label}
              {o.sub ? <small>{o.sub}</small> : null}
            </span>
            {props.chosen.includes(o.id) ? <Icon name="check" size={14} /> : null}
          </Hit>
        ))}
        {found.length ? null : <p>Nothing matches.</p>}
        {found.length > 200 ? <p>{found.length - 200} more. Type to narrow.</p> : null}
      </div>
    </Popup>
  );
}
