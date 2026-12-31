/* The windows of the page: the client and its team, the open requests, the search, the assessment and the schedule. The search and the
   assessment show today's parts until the new windows exist; each has one door here, so the swap is one place. */

import { Dialog } from "@astryxdesign/core/Dialog";
import { useEffect, useState } from "react";
import type { App, Needs } from "../../../../src/screen-types.ts";
import { Button } from "../../_kit/react/button.tsx";
import { Html } from "../../_kit/react/kit.tsx";
import { Window } from "../../_kit/react/window.tsx";
import { AiSampleLine } from "../ai-sample-line.ts";
import { CriterionWindow } from "../criteria/window.tsx";
import { SaidLine } from "../missing.tsx";
import { nothingConnected } from "../not-connected.ts";
import { Head, SearchWindow } from "../search/window.tsx";
import { Assessment, type View } from "./assessment.tsx";
import { Calibrate } from "./calibrate.tsx";
import { draftValue } from "./draft-search.ts";
import { adding } from "./list.ts";
import { readAlone } from "./read.ts";
import { Price, Schedule } from "./schedule.tsx";
import { Clients, FromCrm, Last, Teams } from "./start.tsx";
import { again, S } from "./state.ts";

export type Door = "client" | "request" | "search" | "assess" | "calibrate" | "schedule";

type Props = { K: App; X: Needs; onClose: () => void };
const Done = ({ onClose }: { onClose: () => void }) => (
  <Button kind="dark" label="Done" data-s-done="" onClick={onClose} />
);

function ClientDoor({ K, X, onClose }: Props) {
  return (
    <Window
      title="Client"
      width={760}
      purpose="form"
      onClose={onClose}
      footer={<Done onClose={onClose} />}
      data-nn-door="client"
    >
      <div className="nn-door">
        <Clients K={K} X={X} />
        {S.pool ? <p>The people found join the pool of consultants.</p> : null}
        {S.client && !S.pool ? <Teams key={S.client} K={K} X={X} client={S.client} /> : null}
        {S.client && !S.pool ? <Last K={K} X={X} client={S.client} /> : null}
        <FromCrm K={K} X={X} />
      </div>
    </Window>
  );
}

function RequestDoor({ K, X, onClose }: Props) {
  return (
    <Window
      title="Requests"
      width={640}
      purpose="form"
      onClose={onClose}
      footer={<Done onClose={onClose} />}
      data-nn-door="request"
    >
      <div className="nn-door">
        <FromCrm K={K} X={X} />
      </div>
    </Window>
  );
}

/* said under the fields of the search: that no people search is connected, or that the search written from the text is a sample */
function SearchSaid() {
  const missing = nothingConnected("people-search");
  return (
    <>
      <SaidLine said={missing} />
      {!missing && S.sSample ? <Html html={AiSampleLine.html(true)} className="nn-sample" /> : null}
    </>
  );
}
/* the window of the app's search, with its four ways; it works on a copy, mounted again when a reading of the text ends */
function SearchFields({ K, onClose }: Props) {
  const [value] = useState(() => ({ ...draftValue(), say: S.sq, brief: S.sbrief }));
  return (
    <SearchWindow
      K={K}
      value={value}
      mode="draft"
      jobText={S.jd}
      foot={<SearchSaid />}
      onSave={v => {
        Object.assign(S, {
          sfields: v.fields,
          src: new Set(v.sources),
          sq: v.say ?? S.sq,
          sbrief: v.brief ?? S.sbrief,
          boolTxt: v.fields.key?.expr ?? null
        });
        again();
      }}
      onClose={onClose}
    />
  );
}
function SearchDoor(props: Props) {
  useEffect(() => {
    const t = setTimeout(readAlone);
    return () => clearTimeout(t);
  });
  return <SearchFields key={`${S.reading}|${S.srchFor ?? ""}`} {...props} />;
}

/* one window, the sheet alone: its head holds what can be done and "Done"; calibration takes its place until "Back" */
function AssessDoor({ K, onClose, first = "sheet" }: Props & { first?: View }) {
  const [view, setView] = useState<View>(first);
  useEffect(() => {
    const t = setTimeout(readAlone);
    return () => clearTimeout(t);
  });
  return (
    <>
      <Dialog
        isOpen
        purpose="form"
        onOpenChange={onClose}
        width={1240}
        maxHeight="88dvh"
        padding={0}
        className="nn-assess"
        aria-label="Assessment criteria"
        data-nn-door="assess"
      >
        {view === "sheet" ? (
          <Assessment onCalibrate={() => setView("calibrate")} onDone={onClose} />
        ) : (
          <>
            <Head
              title="Calibration"
              actions={
                <>
                  <Button
                    small
                    icon="chevron-left"
                    label="Back"
                    data-s-view="criteria"
                    onClick={() => setView("sheet")}
                  />
                  <Done onClose={onClose} />
                </>
              }
            />
            <Calibrate K={K} onByHand={() => setView("sheet")} />
          </>
        )}
      </Dialog>
      {adding() ? <CriterionWindow /> : null}
    </>
  );
}

function ScheduleDoor({ onClose }: Props) {
  return (
    <Window
      title="Schedule"
      width={720}
      purpose="form"
      onClose={onClose}
      footer={<Done onClose={onClose} />}
      data-nn-door="schedule"
    >
      <div className="nn-door">
        <Schedule />
        <Price />
      </div>
    </Window>
  );
}

const DOORS = {
  client: ClientDoor,
  request: RequestDoor,
  search: SearchDoor,
  assess: AssessDoor,
  calibrate: (props: Props) => <AssessDoor {...props} first="calibrate" />,
  schedule: ScheduleDoor
};
export function Doors({ door, ...props }: Props & { door: Door | null }) {
  if (!door) return null;
  const Page = DOORS[door];
  return <Page {...props} />;
}
