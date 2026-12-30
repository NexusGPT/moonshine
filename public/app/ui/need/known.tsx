/* What a need says of the people the agency already knew (known.ts): how many of them are in it, with more at a press, and whom the team's
   rules of contact keep out, each with the reason and a way in. */
import { useEffect, useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { List, ListItem } from "@astryxdesign/core/List";
import type { App, KnownPerson, Need } from "../../../../src/screen-types.ts";
import { plus } from "../../_kit/react/page.tsx";
import { AT_ONCE, addAnyway, addKnown, keptOut, knownOf, notRead, readKnown, wasAsked } from "../known.ts";
import { SaidLine } from "../missing.tsx";
import { data } from "../searches/base.ts";

const jobOf = (p: KnownPerson) => {
  if (p.from === "found") return [p.person.title, p.person.company].filter(Boolean).join(" at ");
  const now = p.positions.find(j => !j.to);
  return [now?.title, now?.company].filter(Boolean).join(" at ");
};

/** nobody: whether the page says it when nobody is known, too */
export function KnownPeople({ K, n, draw, nobody }: { K: App; n: Need; draw: () => void; nobody?: boolean }) {
  const [busy, setBusy] = useState(false),
    [who, setWho] = useState(false),
    X = data(K);
  /** does one thing at a time, then draws the need with who joined */
  const act = (what: () => Promise<void>) => {
    setBusy(true);
    void what().finally(() => {
      setBusy(false);
      draw();
    });
  };
  useEffect(() => {
    if (!wasAsked(n)) void readKnown(X, n).then(asked => asked && draw());
  }, [X, n, draw]);
  if (notRead(n))
    return (
      <SaidLine said={{ icon: "triangle-alert", words: "The people you already know could not be read." }}>
        <Button
          size="sm"
          variant="ghost"
          label="Try again"
          isDisabled={busy}
          onClick={() => act(async () => void (await readKnown(X, n)))}
        />
      </SaidLine>
    );
  const k = knownOf(n);
  if (!k) return null;
  const many = plus(k.total, "person", "people"),
    one = (k.here || k.total) === 1;
  return (
    <>
      {k.total ? (
        <SaidLine
          said={{
            icon: "history",
            words: k.here
              ? `${k.here === k.total ? "" : `${k.here} of `}${many} from your earlier searches${k.crm ? " and the CRM" : ""} ${one ? "is" : "are"} in this need, at no cost.`
              : `${many} from your earlier searches${k.crm ? " and the CRM" : ""} ${one ? "matches" : "match"} this need.`
          }}
        >
          {k.next ? (
            <Button
              size="sm"
              variant="ghost"
              label={`Add ${Math.min(AT_ONCE, k.next)}${k.here ? " more" : ""}`}
              isDisabled={busy}
              data-s-known-more=""
              onClick={() => act(() => addKnown(K, X, n, k.here + AT_ONCE))}
            />
          ) : null}
        </SaidLine>
      ) : nobody ? (
        <SaidLine
          said={{
            icon: "history",
            words: `Nobody from your earlier searches${k.crm ? " or the CRM" : ""} matches this need yet.`
          }}
        />
      ) : null}
      {k.ruledOut ? (
        <SaidLine
          said={{
            icon: "user-x",
            words: `${plus(k.ruledOut, "person", "people")} you know ${k.ruledOut === 1 ? "is" : "are"} left out by your team's rules of contact.`
          }}
        >
          <Button
            size="sm"
            variant="ghost"
            label={who ? "Hide them" : "See who"}
            aria-expanded={who}
            data-s-known-out=""
            onClick={() => setWho(!who)}
          />
        </SaidLine>
      ) : null}
      {who && k.ruledOut ? (
        <List density="compact" hasDividers>
          {keptOut(n).map(x => (
            <ListItem
              key={x.who.from === "crm" ? x.who.id : x.who.person.id}
              label={(x.who.from === "crm" ? x.who.name : x.who.person.name) || "Name not given"}
              description={[jobOf(x.who), x.why].filter(Boolean).join(": ")}
              endContent={
                <Button
                  size="sm"
                  variant="secondary"
                  label="Add anyway"
                  isDisabled={busy}
                  onClick={() => act(() => addAnyway(K, X, n, x.who))}
                />
              }
            />
          ))}
        </List>
      ) : null}
    </>
  );
}
