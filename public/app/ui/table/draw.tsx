/* How a cell reads when the list draws nothing of its own for it: by the type of its column. */
import type { ReactNode } from "react";
import { Hit } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { fold } from "../fold.ts";
import { hrefOf, type Kind, type Option, say, sayDate, sayNumber, sayTime } from "./kinds.ts";
import type { TCell } from "./rules.ts";

/** the words searched for are marked */
export function marked(text: string, words: string[]): ReactNode {
  const low = fold(text);
  if (!words.length || low.length !== text.length) return text;
  const out: ReactNode[] = [];
  let at = 0;
  while (at < text.length) {
    let next = -1,
      size = 0;
    for (const w of words) {
      const i = low.indexOf(w, at);
      if (i >= 0 && (next < 0 || i < next || (i === next && w.length > size))) [next, size] = [i, w.length];
    }
    if (next < 0) break;
    if (next > at) out.push(text.slice(at, next));
    out.push(<mark key={next}>{text.slice(next, next + size)}</mark>);
    at = next + size;
  }
  out.push(text.slice(at));
  return out;
}

export const Chip = ({ label, tone = 0, words = [] }: { label: string; tone?: number; words?: string[] }) => (
  <i className={`mt-chip t${tone % 5}`}>{marked(label, words)}</i>
);
export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .map(w => w[0] ?? "")
    .slice(0, 2)
    .join("")
    .toUpperCase();

/** five stars, the first `n` of them lit; in a cell a press on one gives that rating */
export const Stars = ({ n }: { n: number }) => (
  <span className="mt-stars" title={n ? `${n} of 5` : "No rating"}>
    {[1, 2, 3, 4, 5].map(i => (
      <b key={i} data-mt-star={i} className={i <= n ? "on" : ""}>
        <Icon name="star" size={13} />
      </b>
    ))}
  </span>
);

export function drawValue(kind: Kind | undefined, v: TCell, options: Option[], words: string[]): ReactNode {
  const tone = (label: string) =>
    options.find(o => o.label === label)?.tone ?? options.findIndex(o => o.label === label);
  if (kind === "chk")
    return (
      <span className={`mt-box ${v ? "on" : ""}`} title={v ? "Ticked" : "Not ticked"} data-mt-box="">
        <Icon name="check" size={12} />
      </span>
    );
  if (kind === "rate") return <Stars n={Number(v) || 0} />;
  if (v == null || v === "") return null;
  if (Array.isArray(v))
    return v.length ? (
      <span className="mt-chips" title={v.join(", ")}>
        {v.map(x => (
          <Chip key={x} label={x} tone={Math.max(0, tone(x))} words={words} />
        ))}
      </span>
    ) : null;
  const text = String(v);
  switch (kind) {
    case "email":
    case "phone":
    case "link":
      return (
        <span className="mt-link">
          <a
            href={hrefOf(kind, text)}
            {...(kind === "link" ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            title={text}
          >
            {marked(text.replace(/^https?:\/\/(www\.)?/i, ""), words)}
          </a>
          <Hit data-mt-copy={text} label="Copy">
            <Icon name="copy" size={12} />
          </Hit>
        </span>
      );
    case "one":
      return <Chip label={text} tone={Math.max(0, tone(text))} words={words} />;
    case "per":
      return (
        <span className="mt-person" title={text}>
          <b>{initialsOf(text)}</b>
          <span>{marked(text.split(" ")[0], words)}</span>
        </span>
      );
    case "pct":
      return (
        <span className="mt-pct">
          <i style={{ "--v": Math.max(0, Math.min(100, Number(v))) / 100 }} />
          {Number(v)}%
        </span>
      );
    case "num":
    case "money":
      return <span className="mt-num">{`${sayNumber(Number(v))}${kind === "money" ? " €" : ""}`}</span>;
    case "date":
      return <span className="mt-txt">{sayDate(text)}</span>;
    case "datetime":
      return <span className="mt-txt">{sayTime(text)}</span>;
    case "file":
      return (
        <span className="mt-chips">
          <i className="mt-file">
            <Icon name={/\.(png|jpe?g)$/i.test(text) ? "image" : "file-text"} size={12} />
            {text}
          </i>
        </span>
      );
    default:
      return (
        <span className="mt-txt" title={text}>
          {marked(typeof v === "number" ? say(kind, v) : text, words)}
        </span>
      );
  }
}
