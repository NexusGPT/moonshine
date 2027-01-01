/* A text box whose words are given on when the person leaves it, not at each key: a changed word of a criterion has every person of the
   need read again by the AI. */
import { type ReactNode, useEffect, useRef, useState } from "react";
import { AppStore } from "../store.ts";

export function Held(props: {
  value: string;
  onKept: (value: string) => void;
  children: (value: string, type: (value: string) => void) => ReactNode;
}) {
  const [draft, setDraft] = useState(props.value),
    [from, setFrom] = useState(props.value);
  if (from !== props.value) {
    setFrom(props.value);
    setDraft(props.value);
  }
  /* a page that closes while the box still holds the focus keeps what it holds */
  const now = useRef(() => {});
  now.current = () => {
    if (draft !== props.value) props.onKept(draft);
  };
  useEffect(() => AppStore?.onLeave(() => now.current()), []);
  return (
    <fieldset className="as-held" onBlur={() => now.current()}>
      {props.children(draft, setDraft)}
    </fieldset>
  );
}
