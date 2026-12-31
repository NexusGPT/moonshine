/* The head of a person, as the panel and the full page draw it: who they are, and what can be done now. */
import "../../say/index.ts";
import { useState } from "react";
import type { App, Person } from "../../../../../src/screen-types.ts";
import { Button } from "../../../_kit/react/button.tsx";
import { Tag } from "../../../_kit/react/chip.tsx";
import { refusedNow } from "../../do-not-write.ts";
import { DoNotWrite, StopWriting } from "../../do-not-write.tsx";
import { addToSequence } from "../../people/actions.ts";
import { isReal, noContact } from "../../people/members.ts";
import { Reach } from "../../people/reach.tsx";
import { AddToSequence } from "../../sequences/pick.tsx";
import { NoLongerInCrm, PersonMarks } from "../../table/cells.tsx";
import { GetFull } from "../parts.tsx";
import type { View } from "./model.ts";
import type { TabId } from "./tabs.tsx";

export const Who = ({ K, p, v }: { K: App; p: Person; v: View }) => (
  <div className="pr-who">
    <span className="pr-nm">
      <h2 data-pf-who="">{v.name}</h2>
      <Reach K={K} p={{ ...p, linkedin: v.linkedin || p.linkedin }} />
    </span>
    <p>{[v.title, v.company].filter(Boolean).join(" at ")}</p>
    <small>{[v.place, v.years ? `${v.years} years of experience` : ""].filter(Boolean).join(", ")}</small>
  </div>
);

export function Actions({ K, p, v, to }: { K: App; p: Person; v: View; to: (tab: TabId) => void }) {
  const [, redraw] = useState(0),
    stop = noContact(K, p) || refusedNow(p);
  return (
    <>
      <DoNotWrite K={K} p={p} />
      {stop ? null : (
        <div className="pr-ac">
          <Button small icon="mail" label="Email" onClick={() => to("activity")} />
          <Button small icon="notebook-pen" label="Note" onClick={() => to("notes")} />
          <Button
            small
            icon="phone"
            label="Call"
            isDisabled={!v.phones[0]}
            data-tip={v.phones[0] ?? "No phone number"}
            onClick={() => {
              void navigator.clipboard?.writeText(v.phones[0] ?? "");
              K.toast(`${v.phones[0]} copied`);
              window.location.href = `tel:${v.phones[0]?.replace(/\s/g, "")}`;
            }}
          />
          <AddToSequence
            K={K}
            people={[p]}
            onPick={async s => {
              await addToSequence(K, [p], s);
              redraw(n => n + 1);
            }}
            button={{ label: "Sequence", "data-pf-seq": "", "data-say": "person:sequence" }}
          />
        </div>
      )}
    </>
  );
}

export function Marks({ K, p }: { K: App; p: Person }) {
  return (
    <div className="pr-marks">
      <PersonMarks K={K} p={p} />
      <NoLongerInCrm p={p} />
      {p.open_to_work ? (
        <span data-say="person:open">
          <Tag tone="good">Open to work</Tag>
        </span>
      ) : null}
      <GetFull K={K} p={p} />
      {isReal(K) ? <StopWriting K={K} p={p} /> : null}
    </div>
  );
}
