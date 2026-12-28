/* What a screen shows of a person who asked not to be written to again: their words, who said it and when, who lifted it and why; and
   the window that notes it or lifts it, which always asks why. */
import "./do-not-write.css";
import { useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { TextArea } from "@astryxdesign/core/TextArea";
import type { App, Person } from "../../../src/screen-types.ts";
import { Icon } from "../_kit/react/kit.tsx";
import { Window } from "../_kit/react/window.tsx";
import { handleAt, liftOf, type Refusal, refusalOf, refusedNow, setDoNotWrite, sourceOf } from "./do-not-write.ts";
import { partState } from "./not-connected.ts";
import { INBOX } from "./screen-inbox.ts";
import { APPSERVICE } from "./words.ts";

type Asked = { linkedin: string; name: string | null; first: string };
export const askedOf = (K: App, p: Person): Asked | null =>
  p.linkedin && handleAt(p.linkedin) ? { linkedin: p.linkedin, name: p.name ?? null, first: K.first(p) } : null;

/** Notes it (no record holds), or lifts the one that holds. */
export function DoNotWriteWindow({
  K,
  who,
  r,
  onClose
}: {
  K: App;
  who: Asked;
  r: Refusal | null;
  onClose: () => void;
}) {
  const [why, setWhy] = useState(""),
    [busy, setBusy] = useState(false),
    [refused, setRefused] = useState(""),
    lifts = !!r && !r.lifted,
    /* said in a reply, which the service heard too */
    listed = lifts && !r.by && APPSERVICE.keepsNo,
    service = partState("messaging")?.label || "the messaging service";
  const save = async () => {
    setBusy(true);
    const out = await setDoNotWrite(who, !lifts, why.trim());
    setBusy(false);
    if ("refused" in out) return setRefused(out.refused);
    K.toast(
      !lifts
        ? `Nobody writes to ${who.first} any more`
        : out.kept
          ? `Lifted here. ${service} still does not write to ${who.first}`
          : `The team can write to ${who.first} again`
    );
    onClose();
    /* their conversations are refused, or open again: the Inbox reads them anew, and the page is drawn */
    INBOX.readAgain(K);
  };
  return (
    <Window
      data-dnw-ask={lifts ? "lift" : "stop"}
      title={lifts ? `Write to ${who.first} again?` : `Stop writing to ${who.first}?`}
      sub={
        lifts
          ? `${listed ? "" : "The whole team can send messages to them again. "}Their request stays on record, with your name and reason.`
          : "Nobody in the team can message them, and they leave every sequence, until someone lifts this."
      }
      width={520}
      purpose="form"
      onClose={onClose}
      footer={
        <span className="ms-end">
          <Button variant="secondary" label="Cancel" onClick={onClose} />
          <Button
            variant="primary"
            label={lifts ? "Lift it" : "Stop writing"}
            isDisabled={!why.trim()}
            isLoading={busy}
            data-dnw-save=""
            onClick={save}
          />
        </span>
      }
    >
      <div className="dnw-ask">
        {lifts ? <Words r={r} /> : null}
        <TextArea
          label={lifts ? "Why can the team write to them again?" : "What did they say, and where?"}
          rows={3}
          value={why}
          onChange={setWhy}
          data-dnw-why=""
        />
        {listed ? (
          <small>
            {service} keeps its own list of what people answer: its messages and sequences still leave {who.first} out.
            Write from {APPSERVICE.networkName} yourself.
          </small>
        ) : null}
        {refused ? <small role="alert">{refused}</small> : null}
      </div>
    </Window>
  );
}

/** Their words, where they come from, and who lifted it. */
export const Words = ({ r }: { r: Refusal }) => (
  <>
    {r.words ? <q>{r.words}</q> : null}
    <small>{sourceOf(r)}</small>
    {r.lifted ? (
      <>
        <q>{r.lifted.why}</q>
        <small>{liftOf(r)}</small>
      </>
    ) : null}
  </>
);

/** The record of a person, with the way back while it holds; nothing when they never asked. */
export function DoNotWrite({ K, p, className = "" }: { K: App; p: Person; className?: string }) {
  const [asks, setAsks] = useState(false),
    r = refusalOf(p),
    who = askedOf(K, p),
    holds = refusedNow(p);
  if (!r || !who) return null;
  return (
    <div className={`dnw ${className}`} data-dnw={holds ? "holds" : "lifted"}>
      <Icon name={holds ? "ban" : "history"} size={16} />
      <div>
        <b>
          {who.first} asked not to be written to again{holds ? "" : ", and it was lifted"}
        </b>
        <Words r={r} />
      </div>
      {holds ? (
        <Button
          size="sm"
          variant="secondary"
          label="Write to them again"
          data-dnw-lift=""
          onClick={() => setAsks(true)}
        />
      ) : null}
      {asks ? <DoNotWriteWindow K={K} who={who} r={r} onClose={() => setAsks(false)} /> : null}
    </div>
  );
}

/** For a person nobody stopped yet: they said it on the phone, by e-mail or anywhere the messaging service does not read. */
export function StopWriting({ K, p }: { K: App; p: Person }) {
  const [asks, setAsks] = useState(false),
    who = askedOf(K, p);
  if (!who || refusedNow(p)) return null;
  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        label="They asked us to stop writing"
        icon={<Icon name="ban" />}
        data-dnw-stop=""
        onClick={() => setAsks(true)}
      />
      {asks ? <DoNotWriteWindow K={K} who={who} r={null} onClose={() => setAsks(false)} /> : null}
    </>
  );
}
