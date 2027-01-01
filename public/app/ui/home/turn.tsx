/* What stops until the reader acts: the replies to answer, in place, and the tasks. While a stage is chosen, the people
   who stand at it take the list's place. */
import { useRef, useState } from "react";
import { yearsSaid } from "../years-said.ts";
import { Button, Hit } from "../../_kit/react/button.tsx";
import { Face, Icon } from "../../_kit/react/kit.tsx";
import { ageOf } from "../inbox/times.ts";
import { openNeed } from "../needs-list.ts";
import { addressOf } from "../person/address.ts";
import * as home from "../screen-home.ts";
import { INBOX } from "../screen-inbox.ts";
import { APPWORDS } from "../words.ts";
import { Logo } from "../need-parts.tsx";
import type { Ctx } from "./ctx.ts";
import type { Reply } from "./facts.ts";
import type { Tile } from "./grid.ts";
import { useMove } from "./move.ts";

const QUICK: [string, string][] = [
  ["Call", "Thank you for your answer. Which day this week suits you for a call?"],
  ["Description", "Thank you. The full description is attached. Do you have any question?"],
  ["Later", "Thank you for your answer. May we write again in a few months?"]
];
const Who = ({ name, initials }: { name: string; initials: string }) => (
  <Face who={{ n: name, i: initials }} size={28} />
);

/* what was begun in an answer box, kept while the line is closed or the list is another */
const BEGUN = new Map<string, string>();

function Line({ c, r, open, onOpen }: { c: Ctx; r: Reply; open: boolean; onOpen: () => void }) {
  const { K } = c,
    [text, setWords] = useState(() => BEGUN.get(r.id) ?? ""),
    setText = (v: string) => {
      BEGUN.set(r.id, v);
      setWords(v);
    },
    pressed = useRef(false),
    [kept, setKept] = useState<{ said: string; of: string } | null>(null),
    name = r.person.short || r.person.name;
  const send = () => {
    if (kept?.of === text) return;
    INBOX.write(r.id, text.trim() ? text : null);
    const t = INBOX.thread(r.id);
    if (!t) return;
    /* a real send takes the line away when it has gone, and keeps the words when it is refused; a practice one leaves
       nothing, and says so where it was pressed, in the Inbox's words */
    const live = INBOX.liveReply(t),
      said = INBOX.dry(t.ch);
    if (INBOX.send(K, t)) {
      if (!live) setKept({ said, of: text });
      c.redraw();
    }
  };
  return (
    <div
      className={`r7 ${open ? "op" : ""}`}
      data-hm-reply={r.id}
      data-hm-row={r.id}
      /* a mouse chooses as it goes down; a finger may be starting a scroll, and chooses on its tap */
      onPointerDown={e => {
        pressed.current =
          e.pointerType !== "touch" && !e.button && e.target instanceof Element && !!e.target.closest(".r6");
        if (pressed.current) onOpen();
      }}
    >
      <Hit
        className="r6"
        label={r.words ? `${name}: ${r.words}` : name}
        aria-expanded={open}
        onClick={e => {
          if (e.detail === 0 || !pressed.current) onOpen();
          pressed.current = false;
        }}
      >
        <Who name={r.person.name} initials={r.person.initials} />
        <span>
          <b>{name}</b>
          <span className="sn">{r.words}</span>
        </span>
        <span className="e">
          <em className={(r.waited ?? 0) >= 1440 ? "l" : ""} data-x="age">
            {r.waited === undefined ? r.time : ageOf(r.waited)}
          </em>
          <small>{r.channel}</small>
        </span>
      </Hit>
      {open ? (
        <div className="ex">
          <div className="fa7">
            {r.person.headline ? (
              <span>
                <Icon name="briefcase" />
                <span>{r.person.headline.replace(/[\s|·,;/–-]+$/, "")}</span>
              </span>
            ) : null}
            {r.person.location ? (
              <span>
                <Icon name="map-pin" />
                <span>{r.person.location.split(",")[0]}</span>
              </span>
            ) : null}
            {yearsSaid(r.person.years_total) ? (
              <span>
                <Icon name="history" />
                <span>{yearsSaid(r.person.years_total)}</span>
              </span>
            ) : null}
            <Hit className="lnk" label={`Open ${name}`} onClick={() => K.go("o01-person", addressOf(r.person))}>
              {r.person.score != null ? (
                <>
                  Score <b>{r.person.score}</b>
                </>
              ) : (
                "Profile"
              )}
            </Hit>
          </div>
          {r.words ? <div className="qt">{r.words}</div> : null}
          {r.mine ? (
            <div className="cp">
              <textarea
                placeholder={`Reply to ${name.split(" ")[0]}`}
                aria-label={`Reply to ${name}`}
                value={text}
                onChange={e => setText(e.target.value)}
                onKeyDown={e => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send();
                }}
              />
              {kept?.of === text ? (
                <small className="nt8" role="status">
                  <Icon name="shield-check" size={12} /> {kept.said}
                </small>
              ) : null}
              <div className="cb">
                {QUICK.map(([q, words]) => (
                  <Hit key={q} className={`sg6 ${text === words ? "on" : ""}`} label={q} onClick={() => setText(words)}>
                    {q}
                  </Hit>
                ))}
                <span className="sp" />
                <Button
                  kind="dark"
                  small
                  label="Send"
                  isDisabled={!text.trim() || kept?.of === text}
                  data-hm-send=""
                  onClick={send}
                />
              </div>
            </div>
          ) : (
            <p className="qt">A colleague answers this one.</p>
          )}
        </div>
      ) : null}
    </div>
  );
}

function People({ c }: { c: Ctx }) {
  const { F, page, K, X } = c,
    k = c.stage;
  const needs = F.needs.filter(
    n => (!page.client || n.client === page.client) && (!page.need || n.key === page.need) && n.now[k]
  );
  if (!needs.length) return <div className="no7">No one here now</div>;
  return (
    <>
      {needs.map(n => (
        <div key={n.i} className="sg7">
          <div className="gh7">
            <Logo K={K} n={n.n} size="sm" />
            <span>
              <b>{n.need}</b>
              <small>{n.client}</small>
            </span>
            <Button small label={`Open ${n.now[k]}`} onClick={() => openNeed(K, X, n.n)} />
          </div>
          {F.people
            .filter(p => p.nid === n.key && p.k === k && p.v > 0 && p.pid)
            .map(p => (
              <div key={String(p.pid)} className="pr7">
                <Hit
                  label={String(p.person)}
                  onClick={() => {
                    const who = K.P.find(x => x.id === p.pid);
                    if (who) K.go("o01-person", addressOf(who));
                  }}
                >
                  <Who
                    name={String(p.person)}
                    initials={String(p.person)
                      .split(" ")
                      .map(w => w[0])
                      .join("")
                      .slice(0, 2)}
                  />
                  <span>
                    <b>{p.person}</b>
                    <small>{p.place}</small>
                  </span>
                  <i>{p.score}</i>
                </Hit>
              </div>
            ))}
        </div>
      ))}
    </>
  );
}

export function Turn({ c, tile }: { c: Ctx; tile: Tile }) {
  const { F, page, K, X } = c,
    [open, setOpen] = useState<string | null | undefined>(undefined),
    o = tile.o ?? {};
  const inPage = (need: string | undefined) =>
    (!page.need || need === page.need) && (!page.client || F.needs.find(n => n.key === need)?.client === page.client);
  let replies = F.replies.filter(r => (!page.need && !page.client) || inPage(r.need?.key));
  if (o.ord === "score") replies = [...replies].sort((a, b) => (b.person.score ?? 0) - (a.person.score ?? 0));
  const left = F.tasks.filter(t => !t.done).length,
    about = X.open || X.needs.find(Boolean),
    list = useRef<HTMLDivElement>(null),
    place = useRef(0),
    found = replies.findIndex(r => r.id === open),
    /* a line that left (sent, or filtered away) gives its turn to the one that took its place */
    shown =
      open === null ? null : found >= 0 ? open : (replies[open ? place.current : 0]?.id ?? replies.at(-1)?.id ?? null);
  if (found >= 0) place.current = found;
  const rows = c.tab === "replies" ? replies.map(r => r.id) : F.tasks.map(t => String(t.at)),
    { mark, under } = useMove(list, `${c.tab}|${shown}|${rows.join()}`, c.tab);
  if (c.stage >= 0 && c.stage !== 3)
    return (
      <>
        <div className="th">
          <h2>
            <span data-x="turn">Waiting for you</span>
          </h2>
          <div className="end">
            <Hit className="chip7" label={`Close ${APPWORDS.stage(c.stage)}`} onClick={() => c.setStage(-1)}>
              {APPWORDS.stage(c.stage)}
              <Icon name="x" size={12} />
            </Hit>
          </div>
        </div>
        <div className="body">
          <div className="ls6 st9">
            <People c={c} />
          </div>
        </div>
      </>
    );
  return (
    <>
      <div className="th">
        <h2>
          <span data-x="turn">Waiting for you</span>
        </h2>
        <div className="end">
          <span className="seg">
            <Hit
              className={c.tab === "replies" ? "on" : ""}
              label="Replies"
              aria-pressed={c.tab === "replies"}
              data-hm-tab="replies"
              onClick={() => c.setTab("replies")}
            >
              Replies <b>{replies.length}</b>
            </Hit>
            <Hit
              className={c.tab === "tasks" ? "on" : ""}
              label="Tasks"
              aria-pressed={c.tab === "tasks"}
              data-hm-tab="tasks"
              onClick={() => c.setTab("tasks")}
            >
              Tasks <b>{left}</b>
            </Hit>
          </span>
        </div>
      </div>
      <div className="body">
        <div ref={list} className="ls6" data-hm-turn="">
          <span ref={under} className="gl-under" aria-hidden="true" />
          <span ref={mark} className="gl-mark" aria-hidden="true" />
          {c.tab === "replies" ? (
            replies.length ? (
              replies.map(r => (
                <Line
                  key={r.id}
                  c={c}
                  r={r}
                  open={shown === r.id}
                  onOpen={() => setOpen(shown === r.id ? null : r.id)}
                />
              ))
            ) : (
              <div className="no7">
                <Icon name="reply" />
                <b>No reply waits</b>
                <Button small label="Open the inbox" data-go="o01-inbox" />
              </div>
            )
          ) : (
            <>
              {F.tasks.map(t => (
                <div key={t.at} className="r7" data-hm-row={t.at}>
                  <div className={`r6 ${t.done ? "done" : ""}`}>
                    <Hit
                      className="ck"
                      label={`Mark “${t.title}” as done`}
                      role="checkbox"
                      aria-checked={t.done}
                      data-s-done=""
                      onClick={() => home.tick(K, t.at)}
                    >
                      <Icon name="check" size={12} />
                    </Hit>
                    <Hit className="go9" label={t.title} onClick={() => K.go(t.go)}>
                      <b>{t.title}</b>
                      <span className="sn">{t.about}</span>
                    </Hit>
                    <span className="e">
                      <em className={t.tone === "bad" ? "l" : ""}>{t.due}</em>
                    </span>
                  </div>
                </div>
              ))}
              {!F.tasks.length ? (
                <div className="no7">
                  <b>No task waits</b>
                </div>
              ) : null}
              {about ? (
                <Button
                  kind="quiet"
                  small
                  icon="plus"
                  label="Remind me tomorrow"
                  data-s-rem=""
                  data-tip={`Follow up on ${about.need}`}
                  onClick={() => home.addReminder(K, about)}
                />
              ) : null}
            </>
          )}
        </div>
      </div>
    </>
  );
}
