/* The small cells the big tables share: a step, a mark, a text, two lines, a few tokens. */
import "../say/index.ts";
import { yearsSaid } from "../years-said.ts";
import { Badge } from "@astryxdesign/core/Badge";
import type { App, Person } from "../../../../src/screen-types.ts";
import { Icon } from "../../_kit/react/kit.tsx";
import { isFromFile } from "../copy-ids.ts";
import { type ContactMarks, optedOutIn, useMarks } from "../contact-marks.ts";
import { type Linked, refusalOf, refusedNow, sourceOf } from "../do-not-write.ts";
import { webLink } from "../dom.ts";
import { useGone } from "../gone.ts";
import { O01NEEDPAGE as P } from "../screen-need.ts";
import { knownSaid } from "../verdicts.ts";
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
/** beside a score: how many of the scored criteria the profile answers, nothing when it answers them all */
export function Answered({ K, p }: { K: App; p: Person }) {
  const { model } = P.data(K),
    said = knownSaid(model.scored.map(c => model.read(p, c)));
  return said ? (
    <small
      className="num"
      data-known=""
      data-tip={`The profile answers ${said} scored criteria. The others count for little.`}
    >
      {said}
    </small>
  ) : null;
}
/** nobody writes to them: they asked it (their words on hover), or the CRM or their file says so */
export const NoContact = ({ p }: { p?: Linked }) => {
  const r = refusedNow(p) ? refusalOf(p) : null;
  return (
    <span
      data-say="people:mark-stop"
      data-say-line={r ? [r.words && `“${r.words}”`, sourceOf(r)].filter(Boolean).join(" ") : undefined}
    >
      <Pill tone="bad" icon="ban" label={r ? "Asked us to stop" : "Do not contact"} />
    </span>
  );
};
const NoEmail = ({ of }: { of: ContactMarks }) => (
  <span
    data-say="people:mark-noemail"
    data-say-line={`Opted out ${optedOutIn(of)}. ${APPSERVICE.networkCap} is still possible.`}
  >
    <Pill tone="warn" icon="mail-x" label="No e-mail" />
  </span>
);
const NoCalls = () => (
  <span data-say="people:mark-nocalls">
    <Pill tone="mute" icon="phone-off" label="No calls" />
  </span>
);
/** What is known of reaching a person (p: they may have asked us to stop). "Do not contact" says it all, so it stands alone; nobody
    without a mark has a place for one. In a list (small) the two others are their icons: the words would cut the name. */
export function Marks({ of, p, small }: { of: ContactMarks; p?: Linked; small?: boolean }) {
  if (of.doNotContact || refusedNow(p)) return <NoContact p={p} />;
  if (!of.noEmail && !of.noCalls) return null;
  if (!small)
    return (
      <>
        {of.noEmail ? <NoEmail of={of} /> : null}
        {of.noCalls ? <NoCalls /> : null}
      </>
    );
  return (
    <span className="ms-marks">
      {of.noEmail ? (
        <span
          className="warn"
          role="img"
          aria-label="No e-mail"
          data-say="people:mark-noemail"
          data-say-line={`Opted out ${optedOutIn(of)}`}
        >
          <Icon name="mail-x" />
        </span>
      ) : null}
      {of.noCalls ? (
        <span role="img" aria-label="No calls" data-tip="No calls">
          <Icon name="phone-off" />
        </span>
      ) : null}
    </span>
  );
}
/** the marks of a person the app holds, as they are now */
export const PersonMarks = ({ K, p, small }: { K: App; p: Person; small?: boolean }) => (
  <Marks of={useMarks(K, p)} p={p} small={small} />
);
/** a client or a person the CRM no longer lists, or one of a file who was removed: a plain word, nothing is wrong and nothing is to do */
export const LeftCrm = ({ id }: { id?: string | number | null }) => (
  <small className="ms-ic" data-say="people:mark-gone">
    <Icon name="unplug" size={12} />
    <span>{isFromFile(id) ? "Removed from People" : "No longer in the CRM"}</span>
  </small>
);
/** the same beside someone a need or a conversation still holds; nothing for anybody else */
export const NoLongerInCrm = ({ p }: { p: Pick<Person, "bo"> }) =>
  useGone(p.bo?.id) ? <LeftCrm id={p.bo?.id} /> : null;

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
/** under a name: where the person is and the years they worked. A long place is cut short, the years never */
export const PlaceYears = ({ place, years }: { place: string; years: number | null | undefined }) => (
  <small className="ms-place" title={place}>
    <span>{place}</span>
    {yearsSaid(years) ? <span>{`${place ? " · " : ""}${yearsSaid(years)}`}</span> : null}
  </small>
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
