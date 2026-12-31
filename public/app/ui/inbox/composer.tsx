/* The reply box of a conversation. What is typed is kept at once (screen-inbox.ts write), so no redraw and no reload loses it. */
import { type KeyboardEvent, useLayoutEffect, useRef, useState } from "react";
import { Button, Hit } from "../../_kit/react/button.tsx";
import { Html, Icon } from "../../_kit/react/kit.tsx";
import { Menu } from "../../_kit/react/popup.tsx";
import { noAiLine, notReached } from "../ai-draft.ts";
import { AiSampleLine } from "../ai-sample-line.ts";
import { useStop } from "../contact-marks.ts";
import { SaidLine } from "../missing.tsx";
import { held, nothingConnected, notReady } from "../not-connected.ts";
import { INBOX } from "../screen-inbox.ts";
import { APPBRAND, APPSERVICE } from "../words.ts";
import { ChannelSign, type Of } from "./parts.tsx";
import { byMail } from "./said.ts";
import "../say/index.ts";

/** why the reader cannot answer in it: a colleague holds it, or it is on the account of a colleague or of somebody who left */
const readOnly = ({ K, t }: Of) => {
  if (t.shut)
    return "This conversation is on the account of somebody who left the team: nobody can answer in it. Write to them from your own account.";
  return t.srv
    ? "This conversation is on a colleague's account, and only they can answer in it: ask them to."
    : `${INBOX.nameOf(K, INBOX.holder(t))} holds this conversation: ask them to answer, or to hand it over under Held by.`;
};
/** it can be read, asked for, or answered from a conversation of one's own */
const ReadOnly = ({ K, t }: Of) => (
  <div className="ib-cp ib-ro">
    <Icon name="lock" />
    <span className="ib-rot">{readOnly({ K, t })}</span>
    <Button icon="plus" label="New thread" data-s-nt={t.p} onClick={() => INBOX.newThread(K, t.p)} />
  </div>
);
const aiSaid = (real: boolean | undefined, sample: boolean) => {
  const { ai } = INBOX.Q;
  if (ai === "wait") return "Writing…";
  if (ai === "fail") return notReached(!real, "reply");
  return ai === "ok" && !sample ? `Written by ${APPBRAND.name} AI` : "";
};
const by = (ch: string) =>
  ({
    ol: `Reply by ${APPSERVICE.email}`,
    web: `Reply by ${APPSERVICE.email}, to the address of the form`,
    rec: "Reply on a paid message"
  })[ch] || `Reply on ${APPSERVICE.network}`;
const sendSaid = (ch: string) =>
  byMail(ch) ? `Send by ${APPSERVICE.email}` : ch === "rec" ? "Send, paid" : `Send on ${INBOX.CH[ch].name}`;

function Language({ K, t }: Of) {
  const [at, setAt] = useState<HTMLElement | null>(null),
    lang = INBOX.langOf(t);
  return (
    <>
      <Hit
        label="Language of the next draft"
        className="ib-tn ib-lang"
        aria-haspopup="menu"
        data-s-langs=""
        onClick={e => setAt(e.currentTarget)}
      >
        {lang.toUpperCase()}
        <Icon name="chevron-down" size={11} />
      </Hit>
      {at ? (
        <Menu
          by={at}
          label="Language of the next draft"
          onClose={() => setAt(null)}
          items={INBOX.LANGS.map(([id, name]) => ({
            label: id === INBOX.ownLang(t) ? `${name}, like the reply` : name,
            end: id === lang ? <Icon name="check" size={13} /> : undefined,
            run: () => INBOX.setLang(K, t, id),
            hooks: { "data-s-lang": id }
          }))}
        />
      ) : null}
    </>
  );
}

/** why this draft says what it says */
const Why = ({ t }: Pick<Of, "t">) => (
  <ul className="ib-why">
    {(t.draft?.why || t.why || []).map(([does, how]) => (
      <li key={does} data-ib-why="" data-tip={how}>
        <Icon name="check" size={11} className="ib-yes" /> {does}
      </li>
    ))}
  </ul>
);

export function Composer({ K, t }: Of) {
  const { Q } = INBOX,
    [, draw] = useState(0),
    box = useRef<HTMLTextAreaElement>(null),
    p = K.P[t.p],
    stop = useStop(K, p, byMail(t.ch)),
    text = INBOX.textOf(t),
    writing = Q.ai === "wait",
    /* the sample draft, as it was put there */
    sample = Q.smp[t.id] !== undefined && text.trim() === Q.smp[t.id],
    asks = sample && Q.sure === t.id,
    said = aiSaid(t.real, sample);
  /* as tall as its text, up to a third of the window */
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, innerHeight / 3)}px`;
    if (!Q.focus) return;
    Q.focus = false;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  });
  if (INBOX.locked(t)) return <ReadOnly K={K} t={t} />;
  /* sent: the keys of the screen work again (E, J, K) */
  const send = () => INBOX.send(K, t) && box.current?.blur();
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      send();
    } else if (e.key === "Escape") box.current?.blur();
    else return;
    e.stopPropagation();
  };
  const offered = !Q.draft && !text && t.draft;
  return (
    <div className="ib-cp" data-ib-box={Q.draft ? "draft" : ""}>
      {offered ? (
        <Hit label="Use the draft" className="ib-dr" data-s-draft="" onClick={() => INBOX.draft(K, t, true)}>
          <Icon name="sparkles" className="ib-spark" />
          <span className="ib-drt">{t.draft?.t}</span>
          <b className="ib-use">Use</b>
        </Hit>
      ) : null}
      {/* no AI wrote it: said over the text, where it is read first */}
      {sample ? <Html html={AiSampleLine.html(true)} className="ib-line" /> : null}
      <textarea
        ref={box}
        aria-label={`Reply to ${p.short}`}
        placeholder={`Write to ${K.first(p)}`}
        rows={2}
        value={text}
        onChange={e => {
          INBOX.write(t.id, e.target.value);
          if (Q.ai === "none") Q.ai = null;
          draw(n => n + 1);
        }}
        onKeyDown={onKeyDown}
        /* a reload finds the box as it was left */
        onFocus={() => INBOX.tab.put("focus", t.id)}
        onBlur={() => INBOX.tab.put("focus", "")}
        data-s-text=""
      />
      {Q.draft && !sample ? <Why t={t} /> : null}
      {said ? (
        <small className="ib-line" role="status">
          {said}
        </small>
      ) : null}
      {asks ? (
        <small className="ib-note ib-line" role="alert" data-ib-sure="">
          <Icon name="circle-alert" size={12} /> No AI wrote this. Send again to send it as it is.
        </small>
      ) : null}
      {Q.ai === "none" ? <SaidLine said={noAiLine()} /> : null}
      {stop ? (
        <small className="ib-note ib-line" id="ib-stop" data-ib-stop="">
          <Icon name={byMail(t.ch) ? "mail-x" : "ban"} size={12} /> {stop}
        </small>
      ) : null}
      {notReady("messaging") ? (
        <SaidLine said={nothingConnected("messaging")} />
      ) : stop ? null : INBOX.liveReply(t) ? (
        <small className="ib-note ib-line" data-s-live="">
          <Icon name="send" size={12} /> Send writes from your {APPSERVICE.networkName} now. Answering them yourself
          takes them out of any sequence they are in.
        </small>
      ) : Q.draft || text ? (
        <small className="ib-note ib-line" data-ib-goes="">
          <Icon name="shield-check" size={12} /> {INBOX.dry(t.ch)}
        </small>
      ) : null}
      <footer>
        <Hit
          label={by(t.ch)}
          className="ib-tn"
          aria-haspopup="dialog"
          data-ib-by-channel=""
          data-tip={`${by(t.ch)}. Start a thread on another channel`}
          onClick={() => INBOX.newThread(K, t.p)}
        >
          <ChannelSign ch={t.ch} />
          <span>{INBOX.CH[t.ch].name}</span>
          <Icon name="chevron-down" size={11} />
        </Hit>
        <Language K={K} t={t} />
        {Q.draft ? (
          <>
            {[
              ["shorter", "Shorter", "minimize-2"],
              ["friendly", "Another", "refresh-cw"]
            ].map(([tone, label, icon]) => (
              <Hit
                key={tone}
                label={label}
                className="ib-tn"
                isDisabled={writing}
                data-s-suggest={tone}
                onClick={() => INBOX.suggest(K, t, tone)}
              >
                <Icon name={icon} size={13} />
                <span>{label}</span>
              </Hit>
            ))}
          </>
        ) : text || t.draft ? null : (
          <Hit
            label="Draft with AI"
            className="ib-tn ai"
            data-s-draft=""
            data-say="inbox:draftai"
            onClick={() => INBOX.draft(K, t, true)}
          >
            <Icon name="sparkles" size={13} />
            <span>Draft with AI</span>
          </Hit>
        )}
        <span className="ib-sp" />
        {text || Q.draft ? (
          <Button kind="icon" icon="eraser" label="Discard" data-s-undraft="" onClick={() => INBOX.discard(K, t)} />
        ) : null}
        <Button
          kind="dark"
          icon="send-horizontal"
          label={asks ? "Send it as it is" : sendSaid(t.ch)}
          data-tip={/Mac|iPhone|iPad/.test(navigator.userAgent) ? "Send (⌘ Enter)" : "Send (Ctrl Enter)"}
          isLoading={Q.sending.has(t.id)}
          {...(stop
            ? { isDisabled: true, "aria-describedby": "ib-stop" }
            : text.trim()
              ? held("messaging")
              : { isDisabled: true })}
          data-s-send=""
          onClick={send}
        />
      </footer>
    </div>
  );
}
