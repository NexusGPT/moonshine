/* The two sets of criteria as two cards: amber until set, and "To check" while they are as the text was read. */
import "../say/index.ts";
import { Button } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { N } from "./counts.ts";
import type { Door } from "./doors.tsx";
import { searchSet } from "./draft-search.ts";
import { readAgain, searchIsOld, undoReadAgain } from "./read.ts";
import { valuesSaid } from "./search.ts";
import { S } from "./state.ts";
import { O01X } from "../data.ts";
import { inWindowOrder } from "./card-order.ts";

type Card = { id: "search" | "assess"; title: string; set: boolean; said: string };
/** after a change of the text that kept the person's own search */
function Again() {
  const old = S.again?.before ? "read" : S.again || searchIsOld() ? "kept" : "";
  if (!old) return null;
  return (
    <div className="nn-line nn-again" data-s-again={old}>
      <small>{old === "read" ? "Search read again from the text." : "Your search was kept as you set it."}</small>
      {old === "read" ? (
        <Button kind="quiet" small label="Undo" data-s-againundo="" onClick={undoReadAgain} />
      ) : (
        <Button kind="quiet" small label="Read again" isLoading={S.reading} data-s-reread="" onClick={readAgain} />
      )}
    </div>
  );
}

export function Cards({ open }: { open: (door: Door) => void }) {
  const musts = S.ac.filter(c => c.must).length,
    scored = S.ac.length - musts,
    search: Card = {
      id: "search",
      title: "Search criteria",
      set: searchSet(),
      said: S.reading
        ? "Reading the text"
        : [
            ...(S.sfields
              ? inWindowOrder(
                  S.sfields,
                  O01X.groups.map(g => g.id)
                ).slice(0, 4)
              : S.srch
                ? valuesSaid(S.srch).slice(0, 4)
                : []),
            ...(S.boolTxt ? ["Boolean"] : []),
            ...(N.people != null && searchSet() ? [`${N.people} people`] : [])
          ].join(" · ")
    },
    assess: Card = {
      id: "assess",
      title: "Assessment criteria",
      set: S.ac.length > 0,
      said: [musts ? `${musts} must-have` : "", scored ? `${scored} weighted` : ""].filter(Boolean).join(" · ")
    };
  return (
    <>
      <div className="nn-cards">
        {[search, assess].map(c => {
          const check =
            c.set &&
            (c.id === "assess"
              ? [...S.ac, ...S.calls].some(x => x.drafted && !S.seen.rows?.includes(x.id))
              : !S.seen.search && S.srch != null && S.srchFor != null);
          return (
            <div key={c.id} className={`nn-card ${c.set ? (check ? "check" : "ok") : "unset"}`} data-s-card={c.id}>
              <i>
                <Icon name={c.set ? "check" : "triangle-alert"} size={15} />
              </i>
              <div>
                <b data-say={`newneed:${c.id}`} data-say-line={c.set ? c.said : "Not set"}>
                  {c.title}
                </b>
                <small data-s-cardsaid="">{c.set ? `${check ? "To check · " : ""}${c.said}` : "Not set"}</small>
              </div>
              <Button
                small
                label={c.set ? "Edit" : "Set"}
                aria-label={`${c.set ? "Edit" : "Set"} ${c.title}`}
                data-s-open={c.id}
                onClick={() => open(c.id)}
              />
            </div>
          );
        })}
      </div>
      <Again />
    </>
  );
}
