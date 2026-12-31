/* What stands in the card of one word: the picture, the title, what it says and the page's own figure (data-say-line). */
import type { ReactNode } from "react";
import { Html } from "../../_kit/react/kit.tsx";
import "../../_kit/react/say/pictures.css";
import type { Word } from "./index.ts";

export function bodyOf(word: Word, el: Element): ReactNode {
  const n = Number(el.getAttribute("data-say-n") ?? 0),
    line = el.getAttribute("data-say-line"),
    pic = typeof word.pic === "string" ? word.pic : word.pic(n);
  return (
    <div className="say-plain" data-say-open="">
      <Html className="say-pic" html={`<svg viewBox="0 0 268 112" aria-hidden="true">${pic}</svg>`} />
      <div className="say-words">
        <b>{el.getAttribute("data-say-title") ?? word.title}</b>
        <p>{word.text}</p>
        {line ? <small>{line}</small> : null}
      </div>
    </div>
  );
}
