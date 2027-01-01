/* The assessment criteria of a need: the list by importance, one card for the line that is selected, every weight on one scale, and the
   people beside them. It only reads and writes what it is given. */

import { Avatar } from "@astryxdesign/core/Avatar";
import { Button } from "@astryxdesign/core/Button";
import { useRef, useState } from "react";
import { Icon, Press } from "../../_kit/react/kit.tsx";
import { useGlide } from "../../_kit/react/glide.ts";
import { useCross, useHeight, useShares, useTravelLines } from "../cross.ts";
import { Card, Mark } from "./assess-card.tsx";
import { markOf } from "./assess-logic.ts";
import { First } from "./assess-new.tsx";
import "../say/index.ts";
import { type AssessProps, KINDS, type Person9, scores } from "./assess-types.ts";
import "./assess.css";
import { APPSERVICE } from "../words.ts";

export type { AssessProps, Criterion9, Kind9, Level9, Person9 } from "./assess-types.ts";

function People({ of, musts, onScore }: { of: Person9[]; musts: boolean; onScore?: (id: string) => void }) {
  /* three states: who meets every must, who misses one, and for whom it is not known */
  const pass = of.filter(p => !p.miss).length,
    missed = of.filter(p => p.miss?.kind === "no").length,
    unknown = of.length - pass - missed;
  return (
    <aside className="as-people">
      <div className="as-people-h" data-say="need:meet">
        <b>People</b>
        {/* with no must-have there is nothing to meet: how many people, alone */}
        <span data-as-counts="">
          {musts ? (
            <>
              <b>{pass}</b> meet all{missed ? `, ${missed} miss` : ""}
              {unknown ? `, ${unknown} unknown` : ""}
            </>
          ) : (
            <b>{of.length}</b>
          )}
        </span>
      </div>
      <ul>
        {of.slice(0, 8).map(p => (
          <li key={p.id} data-miss={p.miss?.kind}>
            {p.face ?? <Avatar name={p.name} size={20} />}
            <b>{p.name}</b>
            {p.miss ? (
              <small data-tip={p.miss.name}>
                <i data-kind={p.miss.kind}>
                  <Icon name={p.miss.kind === "no" ? "x" : "minus"} size={11} />
                </i>
                {p.miss.name}
              </small>
            ) : null}
            <span className="as-pts">
              {p.was != null && p.was !== p.score ? <var>{p.was}</var> : null}
              {onScore && p.score != null ? (
                <Press
                  label={String(p.score)}
                  data-tip={`How the score of ${p.name} is computed`}
                  data-as-score={p.id}
                  onClick={() => onScore(p.id)}
                />
              ) : (
                (p.score ?? "–")
              )}
            </span>
          </li>
        ))}
      </ul>
    </aside>
  );
}

export function AssessSheet(props: AssessProps) {
  const { items, onAdd, onWeight, actions, people, readOnly, effect, lead, onScore, weighed } = props,
    [own, setOwn] = useState(""),
    picked = props.picked ?? own,
    pick = (id: string) => {
      setOwn(id);
      props.onPick?.(id);
    },
    c = items.find(x => x.id === picked) ?? items[0],
    scored = items.filter(scores),
    sum = scored.reduce((n, x) => n + x.weight, 0),
    list = useRef<HTMLElement>(null),
    main = useRef<HTMLDivElement>(null),
    cardBox = useRef<HTMLDivElement>(null),
    /* a press chooses at once; what is being written is kept first, on the criterion it was written for */
    press = (id: string) => (e: { button: number }) => {
      if (e.button !== 0 || id === c?.id) return;
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      pick(id);
    };
  /* only the words and the picture in the mark cross in: the card, its head, its columns and their edges stay */
  useCross(
    cardBox,
    c?.id,
    ".as-card-h .as-ico > *, .as-card-h h3, .as-card-h p, .as-card-h input, .as-card-h textarea, .as-lv b, .as-lv p, .as-lv small, .as-lv textarea, .as-rule, .as-quote"
  );
  useShares(cardBox, c?.id, ".as-lv");
  useHeight(cardBox);
  useTravelLines(list, ".as-row", "data-s-line");
  useTravelLines(main, ".as-w", "data-w-line");
  /* one ground moves from the line that was chosen to the one that is */
  const score = useRef<HTMLDivElement>(null),
    ground = useGlide(list, ".as-row[data-on]", ".as-row", "data-s-line"),
    weight = useGlide(score, ".as-w[data-on]", ".as-w", "data-w-line");
  return (
    <section className="as" data-s-assess="">
      {props.headless ? null : (
        <header className="as-head">
          {lead ?? <h2>Assessment criteria</h2>}
          <span>{actions}</span>
        </header>
      )}
      {effect}
      <div className="as-cols" data-people={people?.length ? "" : undefined}>
        <nav className="as-list" aria-label="Criteria" ref={list}>
          <span ref={ground.under} className="gl-under" aria-hidden="true" />
          <span ref={ground.mark} className="gl-mark" aria-hidden="true" />
          {KINDS.map(k => {
            const of = items.filter(x => x.kind === k.id);
            return (
              <div key={k.id} data-as-group={k.id}>
                <h3>
                  <Icon name={k.icon} />
                  <span
                    data-say={
                      k.id === "must"
                        ? "need:must"
                        : k.id === "nice" || k.id === "important"
                          ? "need:weight"
                          : undefined
                    }
                  >
                    {k.label}
                  </span>
                  <b>{of.length || ""}</b>
                  {readOnly ? null : (
                    <Button
                      size="sm"
                      variant="ghost"
                      label={`Add to ${k.label}`}
                      icon={<Icon name="plus" />}
                      isIconOnly
                      onClick={() => onAdd(k.id)}
                    />
                  )}
                </h3>
                {of.map(x => (
                  <div
                    key={x.id}
                    className="as-row"
                    data-say="need:criterion"
                    data-on={x.id === c?.id || undefined}
                    onPointerDown={press(x.id)}
                    data-s-line={x.id}
                    data-cr-row={x.id}
                    data-crit={x.id}
                    data-type={x.kind === "must" ? "must" : "nice"}
                  >
                    <Mark c={x} />
                    <Press
                      label={x.name}
                      data-s-cname={x.id}
                      aria-expanded={x.id === c?.id}
                      onClick={() => pick(x.id)}
                    />
                  </div>
                ))}
              </div>
            );
          })}
        </nav>
        <div className="as-main" ref={main}>
          <div ref={cardBox} className="as-card-box">
            {c ? (
              <Card c={c} {...props} />
            ) : props.onWrite && !readOnly ? (
              <First onWrite={props.onWrite} />
            ) : (
              <p className="as-card as-none" data-s-nocrit="">
                No criterion yet.
              </p>
            )}
          </div>
          {/* a people search that scores takes no weight, and says nothing of a must-have */}
          {scored.length && !APPSERVICE.searchScores ? (
            <div className="as-score" ref={score}>
              <span ref={weight.mark} className="gl-mark" aria-hidden="true" />
              <div className="as-score-h">
                <span data-say="need:weight">In the score</span>
                <span>
                  {weighed ? (
                    <small className="as-cal" data-s-weighed="" data-tip={weighed.tip}>
                      {weighed.word}
                    </small>
                  ) : null}
                  <span data-s-wsum="" data-say="need:total">
                    Total {sum}%
                  </span>
                </span>
              </div>
              {scored.map(x => (
                <div
                  key={x.id}
                  className="as-w"
                  data-on={x.id === c?.id || undefined}
                  data-w-line={x.id}
                  onPointerDown={e => {
                    if (e.target instanceof HTMLInputElement) return;
                    press(x.id)(e);
                  }}
                >
                  <Mark c={x} />
                  <Press label={x.name} onClick={() => pick(x.id)} />
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={x.weight}
                    disabled={readOnly}
                    aria-label={`Weight of ${x.name}`}
                    aria-valuenow={x.weight}
                    data-s-w={x.id}
                    style={{ "--as-hue": markOf(x.name, x.kind).hue, "--as-v": x.weight / 100 }}
                    onChange={e => onWeight(x.id, Number(e.target.value))}
                  />
                  <b className="as-fig" data-cr-weight={x.id}>
                    {x.weight}
                  </b>
                </div>
              ))}
            </div>
          ) : null}
        </div>
        {people?.length ? (
          <People
            of={people}
            musts={!APPSERVICE.searchScores && items.some(x => x.kind === "must")}
            onScore={onScore}
          />
        ) : null}
      </div>
    </section>
  );
}
