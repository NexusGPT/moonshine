/* Before the first run of a search: what it costs, and for a search of the CRM which people and which words. */
import { Badge } from "@astryxdesign/core/Badge";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { TextInput } from "@astryxdesign/core/TextInput";
import type { App, SearchRec } from "../../../../src/screen-types.ts";
import { Icon } from "../../_kit/react/kit.tsx";
import { again, data } from "./base.ts";
import { costOf } from "./cost.ts";
import { wordsOf } from "./crm.ts";
import { put } from "./keep.ts";
import { model } from "./model.ts";
import { best } from "./own.ts";
import { Mode } from "./strip.tsx";

const HOOK = { wait: "data-c-wait", read: "data-c-rn", count: "data-c-found", sample: "data-c-count" };
export function Price({ K, S }: { K: App; S: SearchRec }) {
  const c = costOf(K, S);
  if (!c) return null;
  return (
    <p className="srs-price" data-c-count2="" {...{ [HOOK[c.kind]]: "" }}>
      {c.kind === "sample" && S.src !== "Moonshine" && !model(K).real ? <Badge label="Sample" /> : null}
      <span>{c.text}</span>
      {c.note ? <small data-run-place="">{c.note}</small> : null}
    </p>
  );
}

/** a search of the CRM: which people, and the words that are sent */
export function Crm({ K, S }: { K: App; S: SearchRec }) {
  return (
    <div className="srs-form" data-c-crm="">
      <Mode K={K} S={S} />
      {data(K).crm.available ? (
        <SegmentedControl
          size="sm"
          label="Which people of the CRM"
          value={S.bkind || "candidates"}
          onChange={v => {
            S.bkind = v;
            put(K, S, ["bkind", "bq"]);
            again(K);
          }}
        >
          <SegmentedControlItem value="candidates" label="Candidates" data-c-kind="candidates" />
          <SegmentedControlItem value="bench" label="On the bench" data-c-kind="bench" />
        </SegmentedControl>
      ) : null}
      {best(K, S) ? null : (
        <TextInput
          label="Words sent to the CRM"
          size="sm"
          startIcon={<Icon name="search" />}
          value={wordsOf(S)}
          onChange={v => {
            S.bq = v.slice(0, 200);
            again(K);
          }}
          data-c-q=""
        />
      )}
    </div>
  );
}
