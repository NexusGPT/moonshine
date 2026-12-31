/* The small marks of the app: a chip (a filter that is on, taken off by its cross), a tag (a state in a word), the sign of a
   channel, the mark of a client, a card with one or two layers, and the state of a page with nothing in it. */
import "./parts.css";
import type { ComponentProps, ReactNode } from "react";
import { CHANNEL_ICON } from "../channel-icons.ts";
import { hueOf } from "../mark.ts";
import { Hit } from "./button.tsx";
import { Icon } from "./kit.tsx";

export const Chip = ({ children, onRemove, label }: { children: ReactNode; onRemove?: () => void; label?: string }) => (
  <span className="ms-chip">
    {children}
    {onRemove ? (
      <Hit label={`Remove ${label ?? ""}`.trim()} className="ms-x" onClick={onRemove}>
        <Icon name="x" size={12} />
      </Hit>
    ) : null}
  </span>
);

export type Tone = "grey" | "blue" | "orange" | "good" | "bad";
export const Tag = ({ tone = "grey", children }: { tone?: Tone; children: ReactNode }) => (
  <span className={`ms-tag ${tone}`}>{children}</span>
);

const SIGNS = {
  li: ["Network", ""],
  msg: ["Network message", ""],
  inm: ["Paid message", CHANNEL_ICON.inm],
  out: ["Email", CHANNEL_ICON.out],
  web: ["Website", CHANNEL_ICON.web],
  job: ["Job post", CHANNEL_ICON.job]
} as const;
export type Channel = keyof typeof SIGNS;
/** the sign of a channel: blue LinkedIn, violet paid message, orange email, green website, grey job post */
/** `word`: an explained word (data-say) in the place of the plain tip */
export const Sign = ({ of, small, said, word }: { of: Channel; small?: boolean; said?: string; word?: string }) => {
  const [own, icon] = SIGNS[of],
    name = said ?? own; /* the name the settings give the service */
  return (
    <i
      className={`ms-sign ${of} ${small ? "sm" : ""}`}
      role="img"
      aria-label={name}
      data-say={word}
      data-tip={word ? undefined : name}
    >
      {icon ? <Icon name={icon} size={small ? 11 : 14} /> : <b>in</b>}
    </i>
  );
};

/** a client's logo, else its first letter on its own colour */
export const ClientMark = ({ name, logo, size = 28 }: { name: string; logo?: string; size?: number }) => (
  <span className="ms-cl" data-hue={hueOf(name)} style={{ "--s": `${size}px` }} aria-hidden="true">
    {logo ? <img src={logo} alt="" referrerPolicy="no-referrer" /> : name.trim().charAt(0).toUpperCase()}
  </span>
);

/** `layers`: a grey frame with what it names (`title`), and the content on a white sheet inside it */
export const Card = ({
  layers,
  title,
  className = "",
  children,
  ...rest
}: Omit<ComponentProps<"section">, "title"> & { layers?: boolean; title?: ReactNode }) => (
  <section {...rest} className={`ms-card ${layers ? "two" : ""} ${className}`}>
    {title ? <h2>{title}</h2> : null}
    {layers ? <div className="ms-sheet-in">{children}</div> : children}
  </section>
);

/** what a list says when it holds nothing: why, in a few words, and the one thing to do */
export const Empty = ({ title, said, children }: { title: string; said?: string; children?: ReactNode }) => (
  <div className="ms-empty">
    <b>{title}</b>
    {said ? <span>{said}</span> : null}
    {children}
  </div>
);
