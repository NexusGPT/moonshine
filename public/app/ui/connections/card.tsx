/* One service on its card: the logo and the state on the grey frame, what it does on the white sheet inside, and the one thing
   to do next, which opens the connector's own window. The copy of a CRM is on its card. */
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "../../_kit/react/kit.tsx";
import type { Option } from "../connector-pick.ts";
import { copySaid } from "../crm-copy-state.ts";
import { CopyLine } from "../held.tsx";
import { readAnew, SETUP_URL } from "../read-ahead.ts";
import { type Card, CONN } from "../screen-connections.ts";
import { ServiceMark } from "../service-mark.tsx";
import { aboutOf, kindWord } from "../settings/catalog.ts";
import { Own } from "../settings/own.tsx";
import { connect, leave, stopUsing, tryAgain } from "./run.ts";

const { N, COPY } = CONN;

/** The way out of a service that does not work: a click says what comes back, a second one does it. */
function Leave({ c }: { c: Card }) {
  const words = CONN.choices().leave(c.kind),
    asked = N.leaving?.kind === c.kind ? N.leaving : null;
  if (!words) return null;
  if (!asked)
    return (
      <Button size="sm" variant="ghost" label="Stop using it" onClick={() => leave(c.kind)} data-cx-leave={c.kind} />
    );
  return (
    <div className="o01cx-key">
      <small>{words}</small>
      <Button
        size="sm"
        variant="secondary"
        label="Stop using it"
        onClick={() => stopUsing(c.kind)}
        data-cx-leave-yes={c.kind}
      />
      <Button size="sm" variant="ghost" label="Keep it" onClick={() => leave(null)} data-cx-stay="" />
      {asked.problem ? (
        <p role="alert" className="o01cx-no">
          {asked.problem}
        </p>
      ) : null}
    </div>
  );
}

/** the logo of the service in use, or the icon of the part */
export const Mark = ({ logo, icon, size = 22 }: { logo?: Card["logo"]; icon: string; size?: number }) => (
  <span className="st-lg" style={{ "--s": `${size}px` }} aria-hidden="true">
    {logo?.paths?.length ? <ServiceMark {...logo} size={size} /> : <Icon name={icon} size={Math.round(size * 0.82)} />}
  </span>
);

/** These work from the first day, with nothing to connect. */
export const builtIn = (c: Card) =>
  c.state === "connected" &&
  ["file-reading/builtin", "company-logos/site", "sign-in/local", "scheduled-jobs/timer"].includes(CONN.keyOf(c));

const PILL: { [tone: string]: string } = { success: "g", warning: "o", error: "r", neutral: "n" };

/** what the service is told about itself by its account: the permission it lacks, or the account and the group it copies */
function Account({ r }: { r: ReturnType<typeof CONN.rowOf> }) {
  const [lacks, ...more] = r.lacks;
  if (!lacks && !r.who && !r.group && !r.testAccount) return null;
  return (
    <span className="st-acct">
      {lacks ? (
        <span className="o01cx-who">
          Missing <code>{lacks}</code>
          {more.length ? ` and ${more.length} more` : ""}
        </span>
      ) : r.who ? (
        <span className="o01cx-who" title={r.who}>
          {r.who}
        </span>
      ) : null}
      {r.group ? (
        <span className="o01cx-who" title={r.group}>
          {r.group}
        </span>
      ) : null}
      {r.testAccount ? <span className="o01cx-who">Test account</span> : null}
    </span>
  );
}

/** A connector of the settings, as it is now. */
export function Service({ c, quiet }: { c: Card; quiet?: boolean }) {
  const again = () => {
    COPY.leave(); /* asked about again at the next draw */
    void readAnew(SETUP_URL); /* Home draws what was read last while it asks */
    CONN.redraw();
  };
  const r = CONN.rowOf(c),
    k = CONN.keyOf(c),
    about = aboutOf(r.by ? k : "", r.does) /* a service nobody chose is not described */,
    says = [r.why, CONN.refusedCopy(c), N.says[k]].filter(Boolean),
    copy = CONN.copyOf(c),
    built = builtIn(c),
    on = c.state === "connected" || c.state === "failed" || c.state === "stopped",
    busy = !!N.busy[k],
    press = () => (r.tries ? tryAgain(c) : connect(c)),
    name = r.by || r.name,
    button = r.action ? (
      <Button
        size="sm"
        variant={r.main ? (quiet ? "secondary" : "primary") : r.tries ? "secondary" : "ghost"}
        label={r.label}
        className={on ? "st-do" : ""}
        isDisabled={busy}
        onClick={press}
        data-cx-open={r.tries ? undefined : k}
        data-cx-try={r.tries ? k : undefined}
      >
        {r.action}
      </Button>
    ) : null;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a connector and its controls are one group, not a set of form fields
    <article
      role="group"
      className={`st-cd ${on ? "on" : ""}`}
      data-cx-tile={k}
      data-state={c.state}
      data-kind={c.kind}
      aria-label={`${r.name}: ${busy ? "Testing" : r.state}`}
    >
      <header>
        <Mark logo={r.by ? c.logo : undefined} icon={r.icon} />
        <span className="st-t">
          <b>{name}</b>
          {/* the state stands under the name, so that the name is whole */}
          <span className="st-kind">
            <small>{r.by && r.name !== name ? r.name : kindWord(c.kind)}</small>
            {busy || r.state !== "Not connected" || on ? (
              <Badge
                className={`st-pl ${busy ? "n" : PILL[r.tone]}`}
                variant={busy ? "neutral" : r.tone}
                label={busy ? "Testing" : built ? "Built in" : r.state}
              />
            ) : null}
          </span>
        </span>
        {on ? null : button}
      </header>
      {/* the sheet takes the click, the button of the card takes the keyboard */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: the card's button does the same */}
      <div
        className="st-in"
        data-open={r.action ? "" : undefined}
        onClick={e => {
          if (e.target instanceof Element && e.target.closest("button, a, input, [data-cx-copy]")) return;
          if (r.action && !busy) void press();
        }}
      >
        <p className="st-says">{about.says}</p>
        <Account r={r} />
        {says.map(t => (
          <p key={t} role="status" className="st-why">
            {t}
          </p>
        ))}
        {c.kind === "messaging" ? <Own /> : null}
        {r.broken ? <Leave c={c} /> : null}
        {copy ? (
          <div data-cx-copy="">
            <CopyLine
              said={copySaid(copy, !!N.me?.admin, {
                start: () => void COPY.start(),
                again: COPY.again,
                change: () => void connect(c)
              })}
              done={again}
              place="[data-cx-copy]"
            />
          </div>
        ) : null}
        {says.length || copy ? null : (
          <span className="st-tg">
            {about.tags.map(t => (
              <i key={t}>{t}</i>
            ))}
          </span>
        )}
        <footer>
          {r.fixed ? (
            <small>Set on the server</small>
          ) : on && !built && !CONN.isSample(c) ? (
            <small className={c.state === "connected" ? "" : "w"}>
              <i />
              {c.testedAt ? `Tested ${CONN.when(c.testedAt)}` : "Not tested yet"}
            </small>
          ) : built ? (
            <small>
              <i />
              Always on
            </small>
          ) : (
            <small>{CONN.isSample(c) ? "Invented" : "Nothing runs until it is connected"}</small>
          )}
          {on ? button : null}
        </footer>
      </div>
    </article>
  );
}

/** Another service of the same part, which its window tests before it takes the place of the one in use. */
export function Offer({ c, o }: { c: Card; o: Option }) {
  const about = aboutOf(`${c.kind}/${o.name}`, CONN.rowOf(c).does),
    start = () => void connect(c, o.name);
  return (
    <article className="st-cd" data-cx-offer={`${c.kind}/${o.name}`} data-kind={c.kind}>
      <header>
        <Mark logo={o.logo} icon={CONN.rowOf(c).icon} />
        <span className="st-t">
          <b>{o.label}</b>
          <small>{kindWord(c.kind)}</small>
        </span>
        <Button size="sm" variant="secondary" label={`Connect ${o.label}`} onClick={start}>
          Connect
        </Button>
      </header>
      {/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: the card's button does the same */}
      <div className="st-in" data-open="" onClick={start}>
        <p className="st-says">{about.says}</p>
        <span className="st-tg">
          {about.tags.map(t => (
            <i key={t}>{t}</i>
          ))}
        </span>
        <footer>
          <small>Not connected</small>
          <span className="st-how">How to connect</span>
        </footer>
      </div>
    </article>
  );
}

/** a read that failed, with the button that asks again */
export const Failed = ({
  title,
  again,
  ...rest
}: {
  title: string;
  again?: () => void;
  "data-cx-me-again"?: string;
}) => (
  <Banner
    status="error"
    title={title}
    endContent={again ? <Button size="sm" variant="secondary" label="Try again" onClick={again} {...rest} /> : null}
  />
);
