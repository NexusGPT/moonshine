/* One need of a person: a press on its name opens the need; on the rest of the line it is the one the page talks about. */
import type { App } from "../../../../../src/screen-types.ts";
import { Hit } from "../../../_kit/react/button.tsx";
import { Logo } from "../../need-parts.tsx";
import { O01NEED } from "../../screen-need.ts";
import type { NeedRow } from "./model.ts";
import { Ring, Unweighed } from "./parts.tsx";

export function NeedLine({
  K,
  n,
  on,
  said,
  tip,
  pick
}: {
  K: App;
  n: NeedRow;
  on: boolean;
  /** the step or why it is closed, where the line says it */
  said?: string;
  tip?: string;
  pick: () => void;
}) {
  return (
    <div className="pr-nl">
      <Hit label={`${n.name}: show their place in it`} className="pr-nlm" aria-pressed={on} onClick={pick}>
        <Logo K={K} n={n.need} size="sm" />
      </Hit>
      <Hit
        label={`Open ${n.name}, ${n.client}`}
        className="pr-nlo"
        data-pn-open={n.n}
        onClick={() => O01NEED.open(n.n)}
      >
        <span>
          <b className="pr-nm">{n.name}</b>
          <small className="pr-cl">{n.client}</small>
        </span>
      </Hit>
      <Hit label={`${n.name}: show their place in it`} className="pr-nle" aria-pressed={on} onClick={pick}>
        <span className="pr-tail">
          {said ? <small className="pr-said">{said}</small> : null}
          {n.score == null ? <Unweighed K={K} size={34} /> : <Ring v={n.score} tip={tip} />}
        </span>
      </Hit>
    </div>
  );
}
