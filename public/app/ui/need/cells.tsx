/* How a person of the need reads in the table: the name, each column, and the card of a phone. */
import type { ReactNode } from "react";
import { Button } from "@astryxdesign/core/Button";
import { DropdownMenu } from "@astryxdesign/core/DropdownMenu";
import type { App, Criterion, Person } from "../../../../src/screen-types.ts";
import { Face, Html, Icon, Press } from "../../_kit/react/kit.tsx";
import { AddToSequence } from "../sequences/pick.tsx";
import { O01CO } from "../data.ts";
import { fitIn } from "../need-people.ts";
import { useGone } from "../gone.ts";
import { O01NEEDPAGE as P } from "../screen-need.ts";
import { fitSays } from "../searches/judged.ts";
import { Said } from "../searches/person.tsx";
import { NO_SCORE, knownAs, searchScores } from "../search-score.ts";
import {
  Answered,
  LeftCrm,
  NoContact,
  None,
  PersonMarks,
  Pill,
  PlaceYears,
  Profile,
  StepPill,
  Text,
  Tokens,
  Two
} from "../table/cells.tsx";
import type { Col } from "../table/model.ts";
import type { Draw } from "../table/table.tsx";
import { MUSTS, saidOf } from "../verdicts.ts";
import { APPWORDS } from "../words.ts";
import { isReal, gradeOf } from "./facts.ts";

/** the steps a person or the ticked people can be put at, then Skipped */
export function StatusMenu(props: {
  K: App;
  ids: () => number[];
  now?: string;
  /** the menu of the table's model that this one is */
  menu: string;
  bulk?: boolean;
  label: string;
  children?: ReactNode;
}) {
  const { K, menu, bulk } = props,
    { T } = P,
    open = T.state.menu === menu,
    to = async (v: string) => {
      const said = await T.edit(props.ids(), v, !!bulk, true);
      if (said) K.toast(said);
    };
  return (
    <DropdownMenu
      alignment="start"
      isMenuOpen={open}
      onOpenChange={on => (on || open) && T.menu(on ? menu : null)}
      button={{
        size: "sm",
        variant: bulk ? "secondary" : "ghost",
        label: props.label,
        className: bulk ? "" : "nd-st",
        children: props.children,
        "data-t-menu": menu,
        "data-v": props.now
      }}
      /* a line of the table draws its choices only while they show */
      items={(open ? [...P.STEPS, "Skipped"] : []).map((v, i) => ({
        label: (
          <span data-t-bedit={bulk ? "status" : undefined} data-t-cedit={bulk ? undefined : "status"} data-v={v}>
            {v}
          </span>
        ),
        icon: <Icon name={P.SIC[i] ?? "minus"} />,
        endContent: props.now === v ? <Icon name="check" /> : undefined,
        onClick: () => {
          if (v !== props.now) to(v);
        }
      }))}
    />
  );
}

function Status({ K, p }: { K: App; p: Person }) {
  const skip = P.skipped(p),
    now = skip ? "Skipped" : P.STEPS[P.stepOf(p)],
    i = K.idx(p);
  return (
    <span className="nd-status wide">
      <StatusMenu K={K} ids={() => [i]} now={now} menu={`st:${i}`} label={`${now}: change the status of ${p.short}`}>
        <StepPill v={now} />
      </StatusMenu>
      {skip ? (
        <>
          {skip.reason ? (
            <small title={skip.reason} data-s-skr="">
              {skip.reason}
            </small>
          ) : null}
          <Button size="sm" variant="ghost" label="Undo the skip" data-s-unskip={i} onClick={() => P.takeBackSkip(i)}>
            Undo
          </Button>
        </>
      ) : null}
    </span>
  );
}

const Ring = ({ K, p, size }: { K: App; p: Person; size: number }) => <Html html={P.data(K).ringOf(p, size)} />;
const GATES: { [rank: number]: { id: string; said: string; status: string; tone: string; tip: string } } = {
  [MUSTS.failed]: {
    id: "fails",
    said: "Fails",
    status: "not_met",
    tone: "bad",
    tip: "Out of the list: fails a must-have"
  },
  [MUSTS.open]: {
    id: "check",
    said: "To check",
    status: "not_stated",
    tone: "warn",
    tip: "A must-have to check: the profile does not say"
  },
  [MUSTS.likely]: {
    id: "likely",
    said: "Likely",
    status: "probable",
    tone: "",
    tip: "Comes after those who meet every must-have. Likely, but no job, level or date shows it"
  }
};
/** a must-have that is not met or not sure, and which; on a phone's card it has its own line, or its words leave the name no room */
function Gate({ p }: { p: Person }) {
  const g = GATES[P.mustRankOf(p)];
  if (!g) return null;
  const which = P.mustsOf(p, g.status);
  return (
    <small className={`nd-gate wide ${g.tone}`} data-tip={`${g.tip}: ${which}`} data-s-gate={g.id}>
      {g.said}: {which}
    </small>
  );
}
/** the score the people search gave, its reason under the pointer; for somebody it did not find, where they are known from */
function Found({ K, p, size }: { K: App; p: Person; size: number }) {
  const n = P.data(K).open;
  return P.data(K).scoreOf(p) == null ? (
    <small className="z" data-known-as="" data-tip={NO_SCORE()}>
      {knownAs(n, p, P.inCrm(p))}
    </small>
  ) : (
    <span className="nd-score" data-tip={fitSays(fitIn(n, p) ?? {})}>
      <Ring K={K} p={p} size={size} />
    </span>
  );
}
const Match = ({ K, p }: { K: App; p: Person }) => (
  <span className="nd-score">
    <Ring K={K} p={p} size={30} />
    <span className="nd-says">
      <Answered K={K} p={p} />
      <Gate p={p} />
    </span>
  </span>
);

function Reading({ K, p, c }: { K: App; p: Person; c: Criterion }) {
  const X = P.data(K);
  if (X.scoreOf(p) == null) return null;
  const r = X.model.read(p, c),
    level = P.lvl(r),
    said = saidOf(r);
  if (c.must || gradeOf(r) == null)
    return (
      <span data-tip={`${level}, ${said}`}>
        <Pill tone={P.LV[level][0]} icon={P.LV[level][1]} label={level} />
      </span>
    );
  return (
    <span className="nd-read" data-tip={`${c.name}: ${r.v}/10, ${said}`}>
      <span className="num">
        {r.v}
        <small>/10</small>
      </span>
      <i style={{ "--v": r.sure }} className={(P.EV[r.status] || P.EV.not_stated)[1]} />
    </span>
  );
}

function Sequence({ K, p }: { K: App; p: Person }) {
  const name = P.seqOf(p),
    step = P.stepOf(p);
  if (P.noContact(p)) return <None said="No sequence" />;
  if (name)
    return (
      <Two a={name} b={step >= 3 ? "Stopped on the reply" : step === 2 ? APPWORDS.stage(2) : "Waits for step 1"} />
    );
  return (
    <AddToSequence
      K={K}
      people={[p]}
      onPick={s => P.addToSequence([K.idx(p)], s)}
      button={{
        variant: "ghost",
        label: `Add ${p.short} to a sequence`,
        icon: <Icon name="plus" />,
        children: "Add to a sequence"
      }}
    />
  );
}

function Crm({ K, p }: { K: App; p: Person }) {
  const i = K.idx(p),
    since = P.sinceOf(p),
    said = isReal()
      ? P.inCrm(p)
        ? since
          ? `Since ${since}`
          : "In CRM"
        : ""
      : P.inCrm(p)
        ? `Since ${2021 + (i % 4)}`
        : P.stepOf(p) >= 5
          ? "Added 3 December"
          : P.addedToCrm(p)
            ? "Added 4 December"
            : "";
  if (said)
    return (
      <span className="ms-ic" data-s-incrm="">
        <Icon name="database" />
        {said}
      </span>
    );
  if (isReal()) return <None said="Not in the CRM" />;
  return (
    <Button
      size="sm"
      variant="ghost"
      label={`Add ${p.short} to the CRM`}
      icon={<Icon name="plus" />}
      data-s-bd={i}
      onClick={() => P.addToCrm([i])}
    >
      Add to the CRM
    </Button>
  );
}

function Company({ K, p }: { K: App; p: Person }) {
  const { T } = P,
    { company, industry, website } = P.job(p),
    name = String(company || "").trim();
  return name ? (
    <span className="ms-ic">
      <Html html={O01CO(K, name, website)} />
      <Press
        label={name}
        className="ms-lnk"
        data-t-pick="company"
        data-v={name}
        data-tip={`Show only the people of ${name}${industry ? `, ${industry}` : ""}`}
        onClick={() => T.pick("company", [name])}
      >
        {name}
      </Press>
    </span>
  ) : (
    <None />
  );
}

function cell(K: App, c: Col<Person>, p: Person): ReactNode {
  switch (c.id) {
    case "status":
      return <Status K={K} p={p} />;
    case "title":
      return <Text>{P.job(p).title || ""}</Text>;
    case "company":
      return <Company K={K} p={p} />;
    case "fit":
      return <Said fit={fitIn(P.data(K).open, p)} />;
    case "score":
      return searchScores() ? <Found K={K} p={p} size={30} /> : <Match K={K} p={p} />;
    case "exp": {
      const from = P.job(p).from,
        here = from ? (isReal() ? new Date().getFullYear() : 2026) - Number(from) : null;
      return (
        <Two
          a={p.years_total == null ? "" : `${p.years_total} years`}
          b={here == null ? "" : here < 1 ? "new in this role" : `${here} in this role`}
        />
      );
    }
    case "edu": {
      const [school = "", degree] = P.education(p);
      return <Two a={school} b={degree} />;
    }
    case "lang":
      return <Tokens xs={(p.languages || []).map(l => l.name)} />;
    case "skills":
      return <Tokens xs={p.skills || []} />;
    case "seq":
      return <Sequence K={K} p={p} />;
    case "crm":
      return <Crm K={K} p={p} />;
    case "owner": {
      const o = P.ownerNow(p);
      return o ? <Face who={o} /> : <None said="No owner" />;
    }
    case "source": {
      const s = P.sourceOf(p);
      return (
        <span className="ms-ic" title={P.nameOf(s)}>
          <Icon name={s.ic || "search"} />
          <span>{P.nameOf(s)}</span>
        </span>
      );
    }
    case "added":
      return P.addedDay(p);
    case "last":
      return <Text>{P.lastSaid(p)}</Text>;
  }
  const crit = P.data(K).model.crit.find(x => `c-${x.id}` === c.id);
  return crit ? <Reading K={K} p={p} c={crit} /> : null;
}

/** under the name: the town and the years, or that the CRM no longer lists them. The panel beside the list says the town */
const Under = ({ K, p }: { K: App; p: Person }) =>
  useGone(p.bo?.id) ? <LeftCrm id={p.bo?.id} /> : <PlaceYears place={K.city(p)} years={p.years_total} />;
const InCrm = ({ p }: { p: Person }) =>
  !useGone(p.bo?.id) && P.inCrm(p) ? (
    <span className="ms-tdb" role="img" aria-label="In the CRM" data-tip="In the CRM">
      <Icon name="database" />
    </span>
  ) : null;
const Who = ({ K, p, rank }: { K: App; p: Person; rank: number }) => (
  <span className="ms-twho">
    <small className="num" data-tip="Rank by score" data-s-rank="">
      {P.skipped(p) || (searchScores() && P.data(K).scoreOf(p) == null) ? "" : rank}
    </small>
    <Html html={K.av(p, 30)} />
    <span>
      <span className="ms-tname">
        <Press label={p.short} className="ms-open" data-tip={p.short} onClick={() => P.T.spec.open(K.idx(p))}>
          {p.short}
        </Press>
        {P.isNew(p) ? (
          <span className="nd-new" data-tip="New since the last run">
            {" New "}
          </span>
        ) : null}
      </span>
      {P.noContact(p) ? <NoContact p={p} /> : <Under K={K} p={p} />}
    </span>
    {P.noContact(p) ? null : <PersonMarks K={K} p={p} small />}
    <InCrm p={p} />
    <Profile of={p.short} href={p.linkedin} />
  </span>
);

export const drawPeople = (K: App): Draw<Person> => ({
  name: (p, rank) => <Who K={K} p={p} rank={rank} />,
  cell: (c, p) => cell(K, c, p),
  head(c) {
    const { model } = P.data(K),
      crit = model.crit.find(x => `c-${x.id}` === c.id);
    return crit ? (
      <span className="nd-th" title={`${crit.name}: ${crit.def}`}>
        {crit.name} <b className="num">{crit.must ? "must" : `${model.S.w[crit.id]}%`}</b>
      </span>
    ) : undefined;
  },
  value(c, v) {
    if (c.id === "status") return <StepPill v={v} />;
    if (c.id.startsWith("c-") && P.LV[v]) return <Pill tone={P.LV[v][0]} icon={P.LV[v][1]} label={v} />;
  }
});

/** a person on a phone: the name, the score, the job, the two strongest criteria and the step */
export function PersonCard({ K, p, rank }: { K: App; p: Person; rank: number }) {
  const { model, scoreOf } = P.data(K),
    { title, company } = P.job(p),
    top =
      searchScores() || scoreOf(p) == null
        ? []
        : [...model.crit]
            .sort((a, b) =>
              a.must || b.must
                ? Number(!!a.must) - Number(!!b.must)
                : model.read(p, b).v * model.S.w[b.id] - model.read(p, a).v * model.S.w[a.id]
            )
            .slice(0, 2);
  return (
    <div className="ms-tcard">
      <Who K={K} p={p} rank={rank} />
      {searchScores() ? (
        <Found K={K} p={p} size={34} />
      ) : (
        <>
          <span className="nd-score">
            <Ring K={K} p={p} size={34} />
            <Answered K={K} p={p} />
          </span>
          <Gate p={p} />
        </>
      )}
      <p>{[title, company].filter(Boolean).join(" at ")}</p>
      {top.map(c => (
        <span key={c.id} className="ms-ttop">
          <small>{c.name}</small>
          <Reading K={K} p={p} c={c} />
        </span>
      ))}
      <Status K={K} p={p} />
    </div>
  );
}
