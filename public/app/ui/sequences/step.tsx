/* The step that is chosen: one message, as fields or as a person receives it. What the map says is not said again. */

import { TextInput } from "@astryxdesign/core/TextInput";
import { useRef, useState } from "react";
import type { App, Person } from "../../../../src/screen-types.ts";
import { Button, Hit } from "../../_kit/react/button.tsx";
import { Html, Icon } from "../../_kit/react/kit.tsx";
import { Menu } from "../../_kit/react/popup.tsx";
import { Segment } from "../../_kit/react/tabs.tsx";
import { noAiLine } from "../ai-draft.ts";
import { SaidLine } from "../missing.tsx";
import { nothingConnected, notReady } from "../not-connected.ts";
import { SEQ } from "../screen-sequences.ts";
import { insert, Message } from "./field.tsx";
import { toneOf } from "./funnel.ts";
import { Rich } from "./parts.tsx";
import { Ci } from "./signs.tsx";
import { StopAsk } from "./stop-ask.tsx";
import type { Seq } from "./types.ts";

/** a message with no text cannot be sent; an invitation can go without a note */
const unwritten = (x: Seq["steps"][number]) => x.ch !== "inv" && !x.b.trim();

/** the preview takes the focus when it opens, so that the arrows step through people instead of going back to "Text" */
const take = (el: HTMLDivElement | null) => el?.focus({ preventScroll: true });

export function StepSide({ K, s }: { K: App; s: Seq }) {
  const { Q } = SEQ,
    i = Q.step,
    x = s.steps[i],
    c = SEQ.CH[x.ch],
    locked = SEQ.locked(s),
    kinds = locked ? [x.ch] : SEQ.kinds(i),
    ai = Q.ai?.step === x ? Q.ai : null,
    bare = SEQ.campaigns() && x.ch === "inv" && !x.b.trim(),
    readers = SEQ.readers(K, s),
    at = Q.who % Math.max(1, readers.length),
    p = readers.at(at),
    v = SEQ.valuesFor(K, s, p),
    used = Object.keys(SEQ.VARS).filter(k => `${x.b}${x.subj || ""}`.includes(`{${k}}`)),
    missing = used.filter(k => !v[k]).length,
    account = SEQ.account(c.from),
    field = useRef<HTMLDivElement>(null),
    [menu, setMenu] = useState<{ what: "ch" | "var"; by: HTMLElement } | null>(null),
    [stopping, setStopping] = useState<Person | null>(null),
    people = SEQ.people(K, s),
    waiting = people.filter(q => {
      const r = SEQ.runOf(K, s, q);
      return !r?.stopped && Object.keys(r?.steps ?? {}).length === i;
    }),
    filled = SEQ.fill(x.b, SEQ.valuesFor(K, s, people[0]));
  return (
    <aside className={`o01sq-ed ${toneOf(x.ch)}`} data-sq-editor="" aria-label={`Step ${i + 1}`}>
      <header>
        <Hit
          label={`Channel: ${c.l}`}
          className="sq-cs"
          aria-haspopup="menu"
          data-sq-chmenu=""
          isDisabled={kinds.length < 2}
          onClick={e => setMenu({ what: "ch", by: e.currentTarget })}
        >
          <Ci ch={x.ch} />
          <b>{c.l}</b>
          {kinds.length > 1 ? <Icon name="chevron-down" size={14} /> : null}
        </Hit>
        {locked ? null : (
          <Button
            kind="icon"
            icon="trash-2"
            label="Remove this step"
            data-sq-del=""
            isDisabled={s.steps.length < 2 || !!SEQ.placeWhy(s, i)}
            data-tip={SEQ.placeWhy(s, i) || undefined}
            onClick={() => SEQ.removeStep(K)}
          />
        )}
      </header>
      <div className="sq-vw">
        <Segment
          label="Show the message"
          value={Q.show ? "p" : "t"}
          items={[
            { id: "t", label: "Text", hooks: { "data-sq-text": "", "data-say": "sequences:preview" } },
            {
              id: "p",
              label: p ? K.first(p) : "Preview",
              hooks: { "data-sq-prev": String(i), "data-say": "sequences:preview" }
            }
          ]}
          onChange={w => SEQ.pickShow(K, w === "p")}
        />
        {Q.show ? (
          <span className="sq-turn">
            <Button
              kind="icon"
              small
              icon="chevron-left"
              label="Previous person"
              data-sq-who="-1"
              isDisabled={readers.length < 2}
              onClick={() => SEQ.reader(K, -1)}
            />
            <Button
              kind="icon"
              small
              icon="chevron-right"
              label="Next person"
              data-sq-who="1"
              isDisabled={readers.length < 2}
              onClick={() => SEQ.reader(K, 1)}
            />
          </span>
        ) : (
          <Segment
            label="Language"
            value={s.lang || "EN"}
            items={["EN", "FR", "NL"].map(l => ({
              id: l,
              label: l,
              hooks: { "data-sq-lang": l, "data-say": "sequences:lang" }
            }))}
            onChange={l => SEQ.setLang(K, l)}
          />
        )}
      </div>
      {locked ? <p className="sq-lock">{SEQ.LOCKED}.</p> : null}
      {Q.show ? (
        <div className="sq-pv" data-sq-preview="" tabIndex={-1} ref={take}>
          <header>
            <Html html={p ? K.av(p, 28) : ""} />
            <span>
              <b>{p ? p.short : "No one to preview it with yet"}</b>
              <small>{p ? `${at + 1} of ${readers.length} people` : "Add people to see their values"}</small>
            </span>
          </header>
          <div className="o01sq-bubble">
            {x.subj ? (
              <p className="sq-subj">
                <Rich text={x.subj} values={v} />
              </p>
            ) : null}
            <Rich text={x.b} values={v} />
            {bare ? "An invitation goes with no note." : null}
          </div>
          {missing ? (
            <p className="sq-why">
              This person misses {missing} value{missing === 1 ? "" : "s"}. The step is skipped for them.
            </p>
          ) : null}
          {x.ok ? null : (
            <Button
              icon="check"
              label="Looks right"
              data-sq-okpv=""
              isDisabled={unwritten(x)}
              onClick={() => SEQ.looksRight(K)}
            />
          )}
          {notReady("messaging") ? (
            <SaidLine said={nothingConnected("messaging")} />
          ) : (
            <small className="sq-dry" data-sq-dry="">
              {SEQ.goesFrom(account.name, i ? "after the wait" : `at ${SEQ.clock(SEQ.goesFirst(s))}`)}
            </small>
          )}
        </div>
      ) : (
        <div className="sq-box-ed">
          {c.subj ? (
            <div className="sq-su">
              <TextInput
                label="Subject"
                isLabelHidden
                placeholder="Subject"
                isReadOnly={locked}
                value={x.subj || ""}
                onChange={val => SEQ.setSubject(K, val)}
                data-sq-subj=""
              />
            </div>
          ) : null}
          {bare ? (
            <p className="sq-note">An invitation goes with no note.</p>
          ) : locked ? (
            <div className="o01sq-text">
              <Rich text={x.b} />
            </div>
          ) : (
            <Message key={`${s.id}:${i}`} K={K} text={x.b} el={field} />
          )}
          <footer>
            {locked || bare ? null : (
              <>
                <Button
                  kind="quiet"
                  icon="sparkles"
                  label="Write with AI"
                  data-sq-ai=""
                  isLoading={ai?.busy}
                  onClick={() => SEQ.write(K)}
                />
                <Button
                  kind="quiet"
                  icon="braces"
                  label="Add a detail"
                  aria-haspopup="menu"
                  data-sq-detail=""
                  onClick={e => setMenu({ what: "var", by: e.currentTarget })}
                />
              </>
            )}
            <small
              className={`sq-cnt ${c.max && filled.length > c.max ? "bad" : ""}`}
              data-sq-cnt=""
              data-say="sequences:chars"
            >
              <b className="num">{c.max ? filled.length : filled.split(/\s+/).filter(Boolean).length}</b>{" "}
              {c.max ? `of ${c.max.toLocaleString("en")}` : "words"}
            </small>
          </footer>
        </div>
      )}
      {ai?.none ? <SaidLine said={noAiLine()} /> : null}
      {ai?.note ? <p className="sq-why">{ai.note}</p> : null}
      {ai?.changed?.length ? (
        <ul className="sq-changed" data-sq-changed="">
          {ai.changed.map(said => (
            <li key={said}>{said}</li>
          ))}
        </ul>
      ) : null}
      {account.is === "off" ? (
        <p className="sq-why">
          {account.cap} is not connected. <Button kind="quiet" label="Connections" data-go="o01-connections" />
        </p>
      ) : null}
      {s.fresh || x.ok ? (
        <div className="sq-ok">
          <Button
            kind={s.fresh && !x.ok ? "dark" : "white"}
            icon={x.ok ? "check-check" : "check"}
            label={x.ok ? "Checked" : "Mark as checked"}
            aria-pressed={!!x.ok}
            isDisabled={!x.ok && unwritten(x)}
            data-sq-ok=""
            onClick={() => SEQ.check(K)}
          />
        </div>
      ) : null}
      {waiting.length ? (
        <>
          {stopping ? (
            <StopAsk
              names={[stopping.short]}
              onClose={() => setStopping(null)}
              onStop={() => {
                setStopping(null);
                SEQ.stop(K, stopping);
              }}
            />
          ) : null}
          <h4>Next to receive it</h4>
          <ul className="sq-next">
            {waiting.map(q => {
              const w = SEQ.where(K, s, q);
              return (
                <li key={q.id ?? q.short} data-sq-next="">
                  <Html html={K.av(q, 28)} />
                  <span>
                    <b>{q.short}</b>
                    <small>{q.current}</small>
                  </span>
                  <time>{s.state !== "active" ? "Paused" : w.next.replace("Today ", "Today, ") || w.st}</time>
                  <Button
                    kind="icon"
                    small
                    icon="circle-stop"
                    label={`Stop for ${q.short}`}
                    onClick={() => setStopping(q)}
                  />
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
      <Menu
        by={menu?.by ?? null}
        label={menu?.what === "ch" ? "Channel of the step" : "Add a detail"}
        onClose={() => setMenu(null)}
        items={
          menu?.what === "ch"
            ? kinds.map(k => ({
                label: SEQ.CH[k].l,
                icon: SEQ.CH[k].ic,
                run: () => SEQ.setChannel(K, k),
                end: k === x.ch ? <Icon name="check" size={13} /> : undefined,
                hooks: { "data-sq-ch": k }
              }))
            : Object.entries(SEQ.VARS).map(([k, label]) => ({
                label,
                end: v[k] ?? "",
                run: () => field.current && insert(field.current, k),
                hooks: { "data-sq-var": k }
              }))
        }
      />
    </aside>
  );
}
