/* The People part of a need: what its searches and its scores go by, then the table of its people. */

import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Token } from "@astryxdesign/core/Token";
import { useLayoutEffect, useState } from "react";
import type { App, Person } from "../../../../src/screen-types.ts";
import { Button as KitButton } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { plus } from "../../_kit/react/page.tsx";
import { Menu } from "../../_kit/react/popup.tsx";
import { SaidLine } from "../missing.tsx";
import { crmHere } from "../people/members.ts";
import { O01NEEDPAGE as P } from "../screen-need.ts";
import { cwConfirm, cwPropose } from "../search/crit.ts";
import { AddToSequence } from "../sequences/pick.tsx";
import { exportActions, saveCsv } from "../table/files.ts";
import { FilterButton } from "../table/filter.tsx";
import { BigTable } from "../table/table.tsx";
import { drawPeople, PersonCard, StatusMenu } from "./cells.tsx";
import { KnownPeople } from "./known.tsx";
import type { PartOf } from "./parts.tsx";

const Go = ({ label, to }: { label: string; to: string }) => (
  <Button size="sm" variant="ghost" label={label} data-go={to} />
);

/** nobody is scored before a criterion is confirmed: it can be written here, in one sentence */
function FirstCriterion({ K, bump }: PartOf) {
  const S = P.writer(),
    X = P.data(K),
    share = Math.round(100 / (X.model.scored.length + 1)),
    propose = () => cwPropose("need", S.text, bump);
  return (
    <section className="nd-first" data-s-nocrit="">
      <TextInput
        label="No assessment criteria: people are listed, not scored"
        placeholder="Describe who fits this need, in one sentence"
        value={S.text}
        onChange={v => {
          S.text = v;
          bump();
        }}
        onEnter={propose}
        data-s-ncq=""
      />
      <Button variant="secondary" label="Add as a criterion" onClick={propose} data-s-ncgo="" />
      {S.st === "proposed" ? (
        <div className="nd-prop" data-s-ncpop="">
          <ul>
            {S.props.map(p => (
              <li key={p.name} title={p.source}>
                {p.name} <b className="num">{share}%</b>
              </li>
            ))}
          </ul>
          <Go label="Edit on Assessment" to="o01-criteria" />
          <Button
            size="sm"
            variant="ghost"
            label="Discard"
            data-s-cwx="need"
            onClick={() => {
              Object.assign(S, { st: "edit", props: [] });
              bump();
            }}
          />
          <Button
            size="sm"
            variant="primary"
            label="Confirm the criterion"
            icon={<Icon name="check" />}
            data-s-cwok="need"
            onClick={() => {
              const k = cwConfirm(X, "need");
              if (k)
                K.toast(
                  `${k} assessment ${k === 1 ? "criterion is" : "criteria are"} confirmed. The AI now reads the people of this need.`
                );
              P.again(K);
            }}
          />
        </div>
      ) : null}
    </section>
  );
}

/** the heads of the criteria: at most two lines of name, then "Must" or the share of the score, and the whole name in the tip */
function HeadNotes({ K }: { K: App }) {
  const { model } = P.data(K),
    said = model.crit.map(c => {
      const id = CSS.escape(`c-${c.id}`);
      return `.mt th[data-mt-head="${id}"] .mt-hb :has(> svg + span)::after{content:${JSON.stringify(c.must ? "Must" : `${model.S.w[c.id]}%`)}}`;
    });
  useLayoutEffect(() => {
    for (const c of model.crit)
      document
        .querySelector(`#view .mt th[data-mt-head="${CSS.escape(`c-${c.id}`)}"]`)
        ?.setAttribute("data-tip", c.name);
  });
  return <style>{said.join("")}</style>;
}

/** the files of the list, behind one icon at the end of the bar */
function Files({ K }: { K: App }) {
  const [by, setBy] = useState<HTMLElement | null>(null);
  return (
    <>
      <KitButton
        kind="icon"
        icon="download"
        label="Export"
        aria-haspopup="menu"
        data-t-menu="export"
        onClick={e => setBy(e.currentTarget)}
      />
      {by ? <Menu by={by} label="Export" items={exportActions(K, P.T)} onClose={() => setBy(null)} /> : null}
    </>
  );
}

/** what can be done to the ticked people */
function Bulk({ K }: { K: App }) {
  const { T } = P,
    [ask, setAsk] = useState(false),
    n = T.state.tick.size,
    select = async () => {
      const said = await T.edit(P.tickedIds(), P.STEPS[1], true, true);
      if (said) K.toast(said);
    };
  return (
    <>
      <Button
        size="sm"
        variant="secondary"
        label="Mark as selected"
        icon={<Icon name="bookmark" />}
        onClick={select}
        data-t-bedit="status"
        data-v={P.STEPS[1]}
        data-s-keep=""
      />
      <Button
        size="sm"
        variant="secondary"
        label="Skip"
        icon={<Icon name="minus" />}
        onClick={P.skipTicked}
        data-s-bskip=""
      />
      <AddToSequence K={K} people={P.tickedIds().map(i => K.P[i])} onPick={s => P.addToSequence(P.tickedIds(), s)} />
      {crmHere(K) ? (
        <Button
          size="sm"
          variant="secondary"
          label="Add to the CRM"
          icon={<Icon name="database" />}
          onClick={() => P.addToCrm(P.tickedIds())}
          data-s-bbd=""
        />
      ) : null}
      <StatusMenu K={K} ids={P.tickedIds} menu="edit" bulk label="Set status" />
      <Button
        size="sm"
        variant="secondary"
        label="Export CSV"
        icon={<Icon name="download" />}
        onClick={() => saveCsv(K, T, "ticked")}
      />
      <Button
        size="sm"
        variant="secondary"
        label="Remove"
        icon={<Icon name="trash-2" />}
        onClick={() => setAsk(true)}
        data-t-menu="remove"
      />
      <AlertDialog
        isOpen={ask}
        onOpenChange={setAsk}
        title={`Remove ${plus(n, "person", "people")} from this need?`}
        description="They stay in your people, with their messages. A search of this need does not bring them back."
        actionLabel="Remove"
        actionVariant="destructive"
        onAction={() => {
          setAsk(false);
          K.toast(`${plus(T.remove(), "person", "people")} removed from this need`);
        }}
      />
    </>
  );
}

/** what the table says after its count: how many are skipped, and the step that is picked */
function Aside({ K }: { K: App }) {
  const { Q } = P,
    skipped = P.skippedCount();
  return (
    <>
      {skipped && Q.step == null ? (
        <span className="nd-skh" data-s-skh="">
          <small>{skipped} skipped</small>
          <Button
            size="sm"
            variant="ghost"
            label={Q.hideSkipped ? "Show the skipped" : "Hide the skipped"}
            aria-pressed={Q.hideSkipped}
            data-s-hideskip=""
            onClick={() => {
              Q.hideSkipped = !Q.hideSkipped;
              P.again(K);
            }}
          >
            {Q.hideSkipped ? "Show them" : "Hide them"}
          </Button>
        </span>
      ) : null}
      {Q.step == null ? null : (
        <Token
          size="sm"
          icon={<Icon name={P.SIC[Q.step]} size={12} />}
          label={`${P.STEPS[Q.step]}${Q.step < P.STEPS.length - 1 ? " or further" : ""}`}
          onRemove={() => P.pickStep(null)}
          data-s-stepoff=""
        />
      )}
    </>
  );
}

/** the average of the people who have a score; nothing when none has */
function average(K: App, ps: Person[]) {
  const scores = ps.map(p => P.data(K).scoreOf(p)).filter(s => s != null);
  return scores.length ? Math.round(scores.reduce((a, s) => a + s, 0) / scores.length) : null;
}

export function People(part: PartOf) {
  const { K, n } = part,
    { saved, c, found, by, newest } = P.figures(n),
    anyone = P.ranked().length + P.skippedCount() > 0,
    searches = P.searchesOf(n).length,
    toSearches = (label: string) => (
      <Button label={label} icon={<Icon name="search" />} onClick={() => P.pickTab("searches")} />
    ),
    icon = <Icon name="users" size={22} />;
  return (
    <>
      {P.critOk(n) || saved ? null : <FirstCriterion {...part} />}
      {saved ? (
        <EmptyState
          data-s-nopeople=""
          headingLevel={2}
          icon={icon}
          title={`${plus(c[0], "person", "people")} sourced for this need`}
          description="Their profiles are not part of the sample data."
          actions={<Button label="Run a search" icon={<Icon name="search" />} data-go="o01-search" />}
        />
      ) : !anyone && found && newest ? (
        <EmptyState
          data-s-foundline=""
          headingLevel={2}
          icon={icon}
          title={`${plus(found, "person", "people")} found by ${plus(by, "search", "searches")}`}
          description="Open a search to review them."
          actions={
            <Button
              label={`Open ${P.nameOf(newest)}`}
              icon={<Icon name="search" />}
              data-s-opensrch={P.data(K).searches.indexOf(newest)}
              onClick={() => K.go("o01-searches", `state=one&s=${P.data(K).searches.indexOf(newest)}`)}
            />
          }
        />
      ) : !anyone ? (
        <EmptyState
          headingLevel={2}
          icon={icon}
          title="No one yet"
          description={
            searches
              ? "People appear here when a search of this need finds them."
              : "People appear here after the first search of this need."
          }
          actions={toSearches(searches ? "See the searches" : "Set up a search")}
        />
      ) : (
        <>
          <SaidLine said={P.data(K).scoreLine(P.ranked())} />
          <HeadNotes K={K} />
          <BigTable
            K={K}
            T={P.T}
            fold
            draw={drawPeople(K)}
            open={P.Q.person}
            top={<Aside K={K} />}
            tools={
              <>
                <span className="nd-filter">
                  <FilterButton T={P.T} />
                </span>
                <Files K={K} />
              </>
            }
            bulk={<Bulk K={K} />}
            roll={ps => {
              const score = average(K, ps);
              return score == null ? null : (
                <small>
                  average score <b className="num">{score}</b>
                </small>
              );
            }}
            card={p => <PersonCard K={K} p={p} />}
            lineClass={p => (P.skipped(p) || P.failsGate(p) ? "nd-out" : "")}
          />
        </>
      )}
      {/* who the agency already knows, and whom the rules of contact keep out: one quiet line under the list */}
      <KnownPeople K={K} n={n} draw={() => P.again(K)} />
    </>
  );
}
