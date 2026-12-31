/* The Activity of a person: one line of time with everything that was said with them and that happened, filtered by kind. A message is
   answered where it stands, with the composer of the messages. */
import "./activity.css";
import { useState } from "react";
import type { App, Person } from "../../../../../src/screen-types.ts";
import { Button, Hit } from "../../../_kit/react/button.tsx";
import { Icon } from "../../../_kit/react/kit.tsx";
import { refusedNow } from "../../do-not-write.ts";
import { DoNotWrite } from "../../do-not-write.tsx";
import { dayTime } from "../../last-contact.ts";
import { notReady } from "../../not-connected.ts";
import { addToSequence } from "../../people/actions.ts";
import { data, isReal, noContact } from "../../people/members.ts";
import { closed, kept } from "../../profile/actions.ts";
import { Answer } from "../../profile/messages.tsx";
import { notSent, talkOf } from "../../profile/talk.ts";
import { O01INBOX } from "../../screen-inbox.ts";
import { AddToSequence } from "../../sequences/pick.tsx";
import { APPBRAND } from "../../words.ts";
import type { View } from "./model.ts";
import { type Filter, filtersOf, type Item, shownBy, timeline } from "./timeline.ts";

/** everything of a person on one line of time */
export function itemsOf(K: App, p: Person, v: View): Item[] {
  const real = isReal(K),
    events = [...v.events],
    since = real && p.bo?.id ? p.bo.since : null;
  if (since) events.push({ icon: "database", what: "Added from the CRM", sub: "", day: dayTime(since) });
  return timeline({
    first: K.first(p),
    need: data(K).open?.need ?? "",
    said: talkOf(K, p).said,
    lines: v.talk,
    events,
    notes: v.notes.map(n => ({ by: n.w.me ? "you" : n.w.n, text: n.t, when: dayTime(n.at), at: n.at })),
    sample: !real
  });
}

/** the words cut at four lines; a press shows all of them */
function Words({ text, them }: { text: string; them?: boolean }) {
  const [all, setAll] = useState(false);
  return (
    <Hit
      label={all ? "Show less" : text}
      aria-expanded={all}
      className={`pa-words ${them ? "them" : ""}`}
      onClick={() => setAll(!all)}
    >
      <span className={all ? "all" : ""}>{text}</span>
    </Hit>
  );
}

export function Activity({ K, p, v }: { K: App; p: Person; v: View }) {
  const [filter, setFilter] = useState<Filter>("all"),
    talk = talkOf(K, p),
    items = itemsOf(K, p, v),
    filters = filtersOf(items),
    now: Filter = filters.some(([id]) => id === filter) ? filter : "all",
    shown = shownBy(items, now),
    stop = noContact(K, p),
    /* words already typed or drafted are never hidden */
    [answering, setAnswering] = useState(() => !!kept(K, p).draft || (!!talk.draft && isReal(K))),
    mail = shown.filter(x => x.kind === "mail"),
    under = mail.find(x => x.them) ?? mail[0],
    canAnswer = talk.draft != null;
  return (
    <div className="pa">
      <DoNotWrite K={K} p={p} />
      {stop && !refusedNow(p) ? (
        <p className="pa-stop" data-pf-dnc="">
          <Icon name="ban" size={14} />
          <span>
            <b>Do not contact.</b> {APPBRAND.name} offers no message, sequence or send for {K.first(p)}.
          </span>
        </p>
      ) : null}
      {filters.length > 1 && items.length ? (
        <div className="pa-f" role="radiogroup" aria-label="What is shown">
          {filters.map(([id, label]) => (
            <Hit
              key={id}
              label={label}
              role="radio"
              aria-checked={now === id}
              data-pa-f={id}
              onClick={() => setFilter(id)}
            />
          ))}
        </div>
      ) : null}
      {talk.sequence ? (
        <p className="pa-seq">
          <Icon name="workflow" size={14} />
          <b>{talk.sequence}</b>
          <small>{talk.far}</small>
        </p>
      ) : null}
      {items.length ? (
        <ol className="pa-tl">
          {shown.map(x => (
            <li
              key={x.key}
              data-pa-item={x.kind}
              data-ib-by={x.kind === "mail" ? (x.them ? "them" : "me") : undefined}
              data-ib-dry={x.dry ? "" : undefined}
            >
              <i className={x.kind}>
                <Icon name={x.icon} size={12} />
              </i>
              <header>
                <b>{x.title}</b>
                {x.need ? <small>{x.need}</small> : null}
                <time>{x.when}</time>
              </header>
              {x.text ? <Words text={x.text} them={x.them} /> : null}
              {x.dry && !notReady("messaging") ? <small className="pa-dry">{notSent()}</small> : null}
              {x === under && canAnswer ? (
                <div className="pa-answer">
                  {answering ? (
                    <Answer K={K} p={p} />
                  ) : (
                    <Button
                      kind="quiet"
                      small
                      icon="reply"
                      label="Answer"
                      data-pf-answer=""
                      onClick={() => setAnswering(true)}
                    />
                  )}
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="pr-empty">No activity yet.</p>
      )}
      {canAnswer && !under ? <Answer K={K} p={p} /> : null}
      {!talk.said.length && !stop && !talk.sequence && !closed(K) ? (
        <div className="pa-add">
          <AddToSequence
            K={K}
            people={[p]}
            onPick={async one => {
              await addToSequence(K, [p], one);
              K.redraw();
            }}
            button={{ label: "Add to a sequence" }}
          />
        </div>
      ) : null}
      {talk.inbox ? (
        <Button
          kind="quiet"
          small
          icon="inbox"
          label="Answer in the Inbox"
          onClick={() => O01INBOX.openWith(K, K.idx(p))}
        />
      ) : null}
    </div>
  );
}
