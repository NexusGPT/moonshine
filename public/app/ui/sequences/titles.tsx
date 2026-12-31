/* The two pages of outreach, as two titles. */
import type { App } from "../../../../src/screen-types.ts";
import { Hit } from "../../_kit/react/button.tsx";
import { SEQ } from "../screen-sequences.ts";
import { todayCount, useQueue } from "./queue-data.ts";
import "../say/index.ts";

export function Titles({ K, on }: { K: App; on: "list" | "queue" }) {
  const n = todayCount(useQueue(K).queue);
  return (
    <span className="sq-titles">
      <Hit label="Sequences" aria-current={on === "list" ? "page" : undefined} onClick={() => SEQ.pickView(K, "list")}>
        Sequences
      </Hit>
      <Hit
        label="Queue"
        data-sq-queue=""
        data-say="sequences:queue"
        aria-current={on === "queue" ? "page" : undefined}
        onClick={() => SEQ.pickView(K, "queue")}
      >
        Queue{n ? <small>{n}</small> : null}
      </Hit>
    </span>
  );
}
