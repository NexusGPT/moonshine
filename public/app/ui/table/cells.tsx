/* The small cells the big tables share: a step, a mark, a text, two lines, a few tokens. */
import { Badge } from "@astryxdesign/core/Badge";
import { Icon } from "../../_kit/react/kit.tsx";
import { refusalOf, refusedNow, sourceOf } from "../do-not-write.ts";
import { webLink } from "../dom.ts";
import { O01NEEDPAGE as P } from "../screen-need.ts";
import { APPSERVICE } from "../words.ts";
import { fold } from "../fold.ts";

type Tone = "neutral" | "info" | "success" | "warning" | "error" | "cyan";
/** the app's own names of the tones, as Astryx names them */
const TONES: { [tone: string]: Tone } = { good: "success", warn: "warning", bad: "error", info: "info", sky: "cyan" };
export const Pill = ({ tone, icon, label }: { tone: string; icon: string; label: string }) => (
  <Badge
    variant={TONES[tone] ?? "neutral"}
    className={tone === "ink" ? "ms-ink" : ""}
    label={label}
    icon={<Icon name={icon} size={12} />}
  />
);
export const StepPill = ({ v }: { v: string }) => {
  const i = P.STEPS.indexOf(v);
  return i < 0 ? <Pill tone="mute" icon="minus" label={v} /> : <Pill tone={P.STONE[i]} icon={P.SIC[i]} label={v} />;
};
/** nobody writes to them: they asked it (their words on hover), or the CRM says so */
export const NoContact = ({ p }: { p?: { linkedin?: string | null } | null }) => {
  const r = refusedNow(p) ? refusalOf(p) : null;
  return (
    <span
      data-tip={
        r
          ? [r.words && `“${r.words}”`, sourceOf(r)].filter(Boolean).join(" ")
          : "Marked Do not contact in the CRM: no message, no sequence"
      }
    >
      <Pill tone="bad" icon="ban" label={r ? "Asked us to stop" : "Do not contact"} />
    </span>
  );
};

export const None = ({ said = "Not stated" }: { said?: string }) => <span className="z">{said}</span>;
export const Text = ({ children }: { children: string }) =>
  children ? <span title={children}>{children}</span> : <None />;
export const Two = ({ a, b }: { a: string; b?: string }) =>
  a ? (
    <span className="ms-two" title={[a, b].filter(Boolean).join("\n")}>
      <span>{a}</span>
      {b ? <small>{b}</small> : null}
    </span>
  ) : (
    <None />
  );
/** the person's own page on the network, when the address is one of the web */
export const Profile = ({ of, href, from = "" }: { of: string; href: string | null | undefined; from?: string }) => {
  const to = webLink(href);
  return to ? (
    <a
      href={to}
      target="_blank"
      rel="noopener"
      aria-label={`Open ${of} in ${APPSERVICE.network}`}
      data-tip={`Open in ${APPSERVICE.network}${from}`}
    >
      <Icon name="external-link" />
    </a>
  ) : null;
};
/** the first of the values and the count of the others; `first` brings those that hold a searched word to the front */
export function Tokens({ xs: all, first = [], most = 2 }: { xs: string[]; first?: string[]; most?: number }) {
  const has = (x: string) => first.some(w => fold(x).includes(w)),
    xs = first.length ? [...all.filter(has), ...all.filter(x => !has(x))] : all;
  return xs.length ? (
    <span className="ms-toks" title={xs.join(", ")}>
      <span>{xs.slice(0, most).join(", ")}</span>
      {xs.length > most ? <small className="num">+{xs.length - most}</small> : null}
    </span>
  ) : (
    <None />
  );
}
