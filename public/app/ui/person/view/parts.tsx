/* The small parts of a person that the panel and the full page share: the cover with their picture, the lines of fields, the step, the
   mark of a criterion. */

import "../../say/index.ts";
import { type ReactNode, useState } from "react";
import type { App, Person, ScoreRead } from "../../../../../src/screen-types.ts";
import { hueOf } from "../../../_kit/mark.ts";
import { Hit } from "../../../_kit/react/button.tsx";
import { Html, Icon } from "../../../_kit/react/kit.tsx";
import { Popup } from "../../../_kit/react/popup.tsx";
import { data, steps } from "../../people/members.ts";
import { emptyScore, NOTHING_COUNTS, unrated } from "../../score-of.ts";
import { noScore } from "../../verdicts.ts";
import { came, photoOf } from "../photo.ts";
import { copyOf } from "../record.ts";
import { APPSERVICE } from "../../words.ts";

/** their photo: the one of the CRM copy, else the one the search found, else their letters */
export function Picture({ K, p, size }: { K: App; p: Person; size: number }) {
  const id = p.bo?.id ? String(p.bo.id) : "",
    photo = copyOf(id)?.photo || p.photo,
    url = photo ? photoOf(id, photo) : "",
    [bad, setBad] = useState(false);
  if (!url || bad) return <Html className="pr-avh" html={K.av(p, size)} />;
  return (
    <span className="av pr-av" data-hue={hueOf(p.name)} style={{ "--s": `${size}px` }} aria-hidden="true">
      {p.initials}
      <img src={url} alt="" onLoad={() => came(url)} onError={() => setBad(true)} />
    </span>
  );
}

export const Ring = ({ v, size = 28, tip }: { v: number; size?: number; tip?: string }) => (
  <span
    className="ring"
    style={{ "--s": `${size}px`, "--v": v }}
    data-say="person:score"
    data-say-line={tip ?? `This person: ${v} of 100`}
  >
    <b>{v}</b>
  </span>
);

const TONE = ["grey", "blue", "blue", "orange", "good", "good"];
/** the step of a person in a need, as a word on its own ground */
export const StepTag = ({ v }: { v: string }) => (
  <span
    className={`pr-step t-${v === "Skipped" ? "bad" : (TONE[steps().indexOf(v)] ?? "grey")}`}
    data-say="person:step"
    data-say-title={v}
  >
    {v}
  </span>
);

/** the step, and the list of steps when it can change */
export function StepPick({ v, onPick, off }: { v: string; off?: string; onPick: (to: number) => void }) {
  const [by, setBy] = useState<HTMLElement | null>(null);
  if (off) return <StepTag v={v} />;
  return (
    <>
      <Hit
        className="pr-stepb"
        label={`${v}: change the status in this need`}
        aria-haspopup="menu"
        data-pf-menu=""
        onClick={e => setBy(e.currentTarget)}
      >
        <StepTag v={v} />
        <Icon name="chevron-down" size={11} />
      </Hit>
      {by ? (
        <Popup by={by} label="Step" role="menu" onClose={() => setBy(null)}>
          {[...steps(), "Skipped"].map((s, i) => (
            <Hit
              key={s}
              label={s}
              role="menuitem"
              className="ms-mi"
              data-pf-set={i < steps().length ? i : -1}
              onClick={() => {
                setBy(null);
                if (s !== v) onPick(i < steps().length ? i : -1);
              }}
            >
              <span className="ms-mt">{s}</span>
              {s === v ? <Icon name="check" size={14} /> : null}
            </Hit>
          ))}
        </Popup>
      ) : null}
    </>
  );
}

/** one line of a record: what it is and its value; nothing to say is said in grey */
export const Field = ({
  icon,
  name,
  say,
  children
}: {
  icon: string;
  name: string;
  /** the word of person.ts that explains this line */
  say?: string;
  children: ReactNode;
}) => (
  <div className="pr-f">
    <Icon name={icon} size={14} />
    <dt data-say={say ? `person:${say}` : undefined}>{name}</dt>
    <dd>{children || <span className="pr-no">Not stated</span>}</dd>
  </div>
);

export const MARK = (r: ScoreRead) =>
  r.pending
    ? (["ask", "minus"] as const)
    : r.status === "met"
      ? (["y", "check"] as const)
      : r.status === "probable"
        ? (["l", "check"] as const)
        : r.status === "not_met"
          ? (["n", "x"] as const)
          : (["ask", "minus"] as const);
export const Tick = ({ r }: { r: ScoreRead }) => {
  const [tone, icon] = MARK(r);
  return (
    <i className={`pr-tk is-${tone}`}>
      <Icon name={icon} size={11} />
    </i>
  );
};

export const Section = ({
  title,
  said,
  end,
  children,
  say,
  className = ""
}: {
  title: string;
  say?: string;
  said?: ReactNode;
  end?: ReactNode;
  children: ReactNode;
  className?: string;
}) => (
  <section className={`pr-s ${className}`}>
    <h3>
      <span data-say={say ? `person:${say}` : undefined}>{title}</span>
      {said ? <small>{said}</small> : null}
      {end ? <span className="pr-end">{end}</span> : null}
    </h3>
    {children}
  </section>
);

/** the dash where no criterion counts in the score, so there is none; nothing while a score is only not there yet */
export function Unweighed({ K, size, or = null }: { K: App; size: number; or?: ReactNode }) {
  const X = data(K);
  if (APPSERVICE.searchScores) return <Html html={emptyScore(X, size, true, false)} />;
  return unrated(X.model) ? <Html html={noScore(size, NOTHING_COUNTS)} /> : or;
}
