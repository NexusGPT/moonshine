/* Who scores the people of a need, on Connections: the people search, where it can, or the criteria of the need. Read here; a team lead
   changes it in a window that says what each choice does. */
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { useEffect, useState } from "react";
import { Hit } from "../../_kit/react/button.tsx";
import { Window } from "../../_kit/react/window.tsx";
import { CONN } from "../screen-connections.ts";
import { CREW } from "../screen-team.ts";
import { APPSERVICE, APPWORDS } from "../words.ts";
import { O01TLIST } from "../team-list.ts";
import { aboutService } from "./about.ts";
import { Mark } from "./card.tsx";
import "./scoring.css";

type By = ReturnType<typeof CREW.scoredBy>;

/** the demo's people carry scores made from the criteria */
const now = (): By => (CONN.OFFLINE ? "criteria" : CREW.scoredBy());

export function Scoring() {
  const [pick, setPick] = useState<By | null>(null),
    [busy, setBusy] = useState(false),
    [failed, setFailed] = useState(false),
    card = CONN.cards().find(c => c.kind === "people-search");
  /* whether this person leads the team is in the team's own list, which this page has not asked for */
  useEffect(() => {
    if (!CONN.OFFLINE && !O01TLIST.state.data) void Promise.resolve(O01TLIST.reread()).then(CONN.redraw);
  }, []);
  if (!card || !(APPSERVICE.searchCanScore || CONN.OFFLINE)) return null;
  const search = CONN.rowOf(card).by,
    choices: { by: By; name: string; says: string; sets: string }[] = [
      {
        by: "search",
        name: search,
        says: "Its own score and its reason, for each person it finds",
        sets: "Weights and Calibrate are not used."
      },
      {
        by: "criteria",
        name: "Your criteria",
        says: "The AI reads each profile against the criteria of the need",
        sets: "Weights and Calibrate set the score."
      }
    ],
    mark = (by: By, size: number) =>
      by === "search" ? (
        <Mark logo={card.logo ?? aboutService(card.kind, card.name)?.logo} icon="search" size={size} />
      ) : (
        <Mark icon="scale" size={size} />
      ),
    shown = choices.find(c => c.by === now()) ?? choices[0],
    may = CONN.OFFLINE || !CREW.signedIn() || CREW.leads();
  const save = async () => {
    if (!pick) return;
    setBusy(true);
    if (await CREW.scoreBy(pick)) return location.reload();
    setBusy(false);
    setFailed(true);
  };
  return (
    <section className="sc-row" aria-label="Who scores people" data-cx-scoring={shown.by}>
      {mark(shown.by, 16)}
      <span>
        <b>Scores by {shown.by === "search" ? shown.name : "your criteria"}</b>
        <small>{shown.says}</small>
      </span>
      {may ? (
        <Button
          size="sm"
          variant="secondary"
          label="Change"
          onClick={() => setPick(shown.by)}
          data-cx-scoring-edit=""
        />
      ) : O01TLIST.state.data ? (
        <small>Only a {APPWORDS.role("lead").toLowerCase()} changes this</small>
      ) : null}
      {pick ? (
        <Window
          title="Who scores people"
          width={560}
          onClose={() => setPick(null)}
          footer={
            <>
              {CONN.OFFLINE ? <small className="sc-note">The demo keeps your criteria</small> : null}
              <Button variant="secondary" label="Cancel" onClick={() => setPick(null)} />
              <Button
                variant="primary"
                label="Save for the team"
                isLoading={busy}
                isDisabled={CONN.OFFLINE || pick === shown.by}
                onClick={save}
                data-cx-scoring-save=""
              />
            </>
          }
        >
          <div className="sc-two" role="radiogroup" aria-label="Who scores people">
            {choices.map(c => (
              <Hit
                key={c.by}
                label={c.name}
                role="radio"
                aria-checked={pick === c.by}
                className={`sc-one ${pick === c.by ? "on" : ""}`}
                onClick={() => setPick(c.by)}
                data-cx-score-by={c.by}
              >
                <span className="sc-in">
                  {mark(c.by, 20)}
                  <b>{c.name}</b>
                  <small>{c.says}.</small>
                  <small>{c.sets}</small>
                </span>
              </Hit>
            ))}
          </div>
          {failed ? <Banner status="error" title="Not saved. Try again." /> : null}
        </Window>
      ) : null}
    </section>
  );
}
