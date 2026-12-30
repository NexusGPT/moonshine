/* The last step of a new need: it is made and its first search runs (run.ts), with the first people it found and what was set. */
import { useEffect } from "react";
import { Button } from "@astryxdesign/core/Button";
import { List, ListItem } from "@astryxdesign/core/List";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import type { App, Needs, Person } from "../../../../src/screen-types.ts";
import { Html, Icon } from "../../_kit/react/kit.tsx";
import { Title, plus } from "../../_kit/react/page.tsx";
import { SaidLine } from "../missing.tsx";
import { KnownPeople } from "../need/known.tsx";
import { many } from "../need/parts.tsx";
import { O01NEEDPPL } from "../screen-need.ts";
import { O01SRGO } from "../screen-searches.ts";
import { shared } from "../shared.ts";
import { AppStore } from "../store.ts";
import { APPBRAND, APPSERVICE } from "../words.ts";
import { SAMPLE, noSource } from "./counts.ts";
import type { StepOf } from "./newneed.tsx";
import { Line } from "./parts.tsx";
import { asksNothing, firstRun, made, runSaid } from "./run.ts";
import { scheduleSaid } from "./schedule.ts";
import { valuesSaid } from "./search.ts";
import { S, again, asked, clearDraft, request, restart, shown, sources } from "./state.ts";
import { wordsIn } from "./text.ts";
import { source } from "./weights.ts";

/** the first five of the need, in the order of its page */
function first(K: App, X: Needs): Person[] {
  const n = X.open;
  if (!n) return [];
  if (X.real) return O01NEEDPPL.of(n).people.slice(0, 5);
  return K.P.filter(p => n.people?.includes(K.idx(p)))
    .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
    .slice(0, 5);
}
function runNow(K: App, X: Needs) {
  const s = made(X),
    at = S.madeAt;
  if (!s || at == null) return K.toast("The first search was not found");
  O01SRGO(at);
  K.go("o01-searches", `s=${at}`);
  K.setState("one");
}

function Found({ K, X, people, reading }: StepOf & { people: Person[]; reading: boolean }) {
  if (!people.length) return null;
  return (
    <>
      <small>{reading ? "Found so far, best match first" : "Best match first"}</small>
      <SaidLine said={X.scoreLine(people)} />
      <List>
        {people.map(p => (
          <ListItem
            key={String(p.id)}
            data-s-top={K.idx(p)}
            startContent={<Html html={K.av(p, 32)} />}
            label={<span data-s-name="">{p.short || p.name}</span>}
            description={p.current || p.headline || ""}
            endContent={<Html html={X.real ? X.ringOf(p, 30, X.open) : K.ring(p, 30)} />}
          />
        ))}
      </List>
    </>
  );
}
/** SAMPLE: how far an invented run got */
const Progress = ({ found }: { found: number }) => (
  <>
    {S.src.has("LinkedIn") ? (
      <ProgressBar
        label={`${APPSERVICE.searchHead}: 312 of ${many(SAMPLE.people)} profiles read, ${found - 1} found`}
        value={312}
        max={SAMPLE.people}
      />
    ) : null}
    {S.src.has("CRM") ? (
      <ProgressBar label={`CRM: ${many(SAMPLE.crm)} of ${many(SAMPLE.crm)} read, 1 found`} value={1} max={1} />
    ) : null}
  </>
);

function FirstSearch({ K, X, people }: StepOf & { people: Person[] }) {
  const { frun: run } = S,
    failed = !!run && !run.busy && !!run.err && !run.source,
    said = run && runSaid(run, people.length > 0),
    from = sources()
      .map(s => (s === "CRM" ? "the CRM" : APPSERVICE.search))
      .join(" and "),
    /* the people the agency knew are there before the search ran */
    waits = !run && !(X.real ? made(X)?.run : people.length),
    empty = asksNothing(),
    none = noSource(),
    state = said ? said.state : waits ? "Not run yet" : "Done";
  return (
    <section {...(run ? { "data-s-frun": "" } : {})}>
      <Title
        said={
          <span {...{ [state === "Running" ? "data-s-fsrun" : waits ? "data-s-notrun" : "data-s-fsstate"]: "" }}>
            {state}
          </span>
        }
        end={
          (waits || failed) && !none && !empty && S.first === "now" && S.madeAt != null ? (
            <Button
              size="sm"
              variant="secondary"
              label="Run the search now"
              icon={<Icon name="play" />}
              data-s-runnow=""
              onClick={() => runNow(K, X)}
            />
          ) : null
        }
      >
        First search
      </Title>
      {run ? (
        <Line icon={run.busy ? "loader" : failed ? "cloud-off" : "search"}>{said?.text}</Line>
      ) : waits && empty ? (
        <Line icon="search">
          The search says nobody to look for yet. Add a title, a place or a skill to it under Searches on the need, then
          run it there.
        </Line>
      ) : waits ? (
        <Line icon="search">
          The search has not run on this need yet. Its people show here, and under People on the need, once it runs
          {S.first === "now" || none ? "" : " tomorrow at 07:00"}.{none ? "" : ` It looks in ${from}.`}
        </Line>
      ) : null}
      {waits ? <SaidLine said={none} /> : null}
      {X.real && X.open ? <KnownPeople K={K} n={X.open} draw={again} nobody /> : null}
      {!X.real && people.length ? <Progress found={people.length} /> : null}
      <Found K={K} X={X} people={people} reading={state === "Running"} />
    </section>
  );
}

function WhatYouSet({ X }: { X: Needs }) {
  const scored = S.ac.filter(c => !c.must),
    musts = S.ac.length - scored.length,
    values = S.srch ? valuesSaid(S.srch) : [],
    text = wordsIn(S.jd),
    facts = [
      ["Client", S.pool ? "No client, for the pool" : [S.client, S.team].filter(Boolean).join(" · ")],
      [
        "Job description",
        text ? `${request(X) && S.tab === "crm" ? "From the CRM, " : ""}${plus(text, "word")}` : "None"
      ],
      ["Search", values.join(", ") || "No search value"],
      ["Must-haves", musts || "None"],
      ["Scored", scored.map(c => `${c.name} ${S.w[c.id] || 0}%`).join(", ") || "None"],
      ["Weights", source().title],
      ["Schedule", scheduleSaid()]
    ];
  return (
    <section>
      <Title>What you set</Title>
      <MetadataList columns="single" label={{ position: "start", width: 104 }}>
        {facts.map(([label, value]) => (
          <MetadataListItem key={label} label={String(label)}>
            {value}
          </MetadataListItem>
        ))}
      </MetadataList>
    </section>
  );
}

export function Done({ K, X }: StepOf) {
  const people = first(K, X),
    asks = S.cal === "now" && S.ac.some(c => !c.must),
    fail = S.saveFail && !S.saveFail.ok ? S.saveFail : null;
  /* a 500 or a dropped write: the store retries on its own; when that write lands, this step tells the truth again */
  useEffect(() => {
    if (fail?.reason !== "offline" || !X.open) return;
    const same = asked(),
      n = X.open;
    const t = setInterval(() => {
      if (!same() || !shown()) return;
      const stop = AppStore.refused(),
        lost = (AppStore.error() || "").includes("401");
      if (stop || lost) {
        clearInterval(t);
        S.saveFail = stop
          ? { ok: false, reason: "refused", line: stop }
          : {
              ok: false,
              reason: "signed-out",
              line: "You are signed out, so your last change is not saved. Sign in to save it."
            };
        again();
        return;
      }
      if (!AppStore.online() || AppStore.error()) return;
      clearInterval(t);
      void AppStore.flush().then(wrote => {
        if (!same() || !shown()) return;
        if (!wrote.ok) {
          S.saveFail = wrote;
          again();
          return;
        }
        S.saveFail = null;
        K.toast(`${n.need} created and saved`);
        again();
        void firstRun(K, n);
      });
    }, 200);
    return () => clearInterval(t);
  }, [K, X.open, fail]);
  return (
    <>
      <section className="nn-made">
        <Icon name={S.saving ? "loader" : fail ? "triangle-alert" : "circle-check"} size={22} />
        <div role={fail ? "alert" : "status"}>
          <h2>{S.saving ? "Saving the need" : fail ? "The need is not saved" : "The need is created"}</h2>
          <small>{S.saving ? `Being saved in ${APPBRAND.name}` : fail ? fail.line : `Saved in ${APPBRAND.name}`}</small>
          {fail?.reason === "signed-out" ? (
            <Button
              variant="secondary"
              label="Sign in"
              data-s-signin=""
              onClick={() => location.assign("/app/welcome/index.html")}
            />
          ) : null}
        </div>
        <span className="ms-end">
          <Button
            variant="secondary"
            label="Another need"
            icon={<Icon name="plus" />}
            data-s-again=""
            onClick={() => {
              restart();
              clearDraft();
              K.setState("start");
            }}
          />
          <Button
            variant="primary"
            label="Open the need"
            endContent={<Icon name="arrow-right" />}
            isDisabled={S.saving || !!fail}
            data-s-open=""
            onClick={() => K.go("o01-need")}
          />
        </span>
      </section>
      <div className="nn-two">
        <div className="nn-col">
          <FirstSearch K={K} X={X} people={people} />
        </div>
        <aside className="nn-col">
          {asks ? (
            <section>
              <Title
                end={
                  <Button
                    size="sm"
                    variant="secondary"
                    label="Review people"
                    icon={<Icon name="scale" />}
                    isDisabled={!people.length}
                    data-s-calgo=""
                    onClick={() => {
                      /* the Criteria page opens on the first person */
                      shared.O01CRGO = Date.now();
                      K.go("o01-criteria");
                    }}
                  />
                }
              >
                Next: calibrate the weights
              </Title>
              <small>
                {people.length
                  ? "Review people from the first search one at a time"
                  : "Calibration opens when the first search has found people"}
              </small>
            </section>
          ) : null}
          <WhatYouSet X={X} />
        </aside>
      </div>
    </>
  );
}
