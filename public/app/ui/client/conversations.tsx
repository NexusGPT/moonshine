/* The Conversations tab: those of the Inbox about the needs of the client, need by need. A click opens the Inbox on the need. */
import { Button } from "@astryxdesign/core/Button";
import { ListItem } from "@astryxdesign/core/List";
import { Face } from "../../_kit/react/kit.tsx";
import { Pill } from "../table/cells.tsx";
import { newNeed, useKept } from "./page.ts";
import { Find, Folded, Nothing, Small, Which } from "./parts.tsx";
import { flat, openInbox, talksOf, yourTurn } from "./record.ts";
import type { Talk, Visit } from "./types.ts";

const stateOf = (t: Talk) => (t.closed ? "closed" : yourTurn(t) ? "turn" : "wait");
const State = ({ t }: { t: Talk }) => {
  const s = stateOf(t);
  if (s === "closed") return <Pill tone="mute" icon="archive" label="Closed" />;
  return s === "turn" ? (
    <Pill tone="info" icon="reply" label="Your turn" />
  ) : (
    <Pill tone="mute" icon="clock" label="Waiting" />
  );
};

export const TalkItem = ({ v, t }: { v: Visit; t: Talk }) => (
  <ListItem
    data-cl-talk={t.id}
    startContent={<Face who={{ n: t.name, i: "" }} size={28} />}
    label={
      <span className={t.unread ? "cl-unread" : ""} data-tip={t.unread ? "Unread" : undefined}>
        {t.name}
        {t.channel ? <small> {t.channel}</small> : null}
      </span>
    }
    description={
      t.last
        ? [t.lastBy, t.last].filter(Boolean).join(": ")
        : stateOf(t) === "turn"
          ? "They wrote and wait for your answer"
          : "Waiting for a reply"
    }
    endContent={
      <span className="cl-end">
        <State t={t} />
        {t.time ? <small>{t.time}</small> : null}
      </span>
    }
    onClick={() => openInbox(v, t.need)}
  />
);

export function Conversations({ v }: { v: Visit }) {
  const [which, setWhich] = useKept("talks", "all"),
    [word, setWord] = useKept("talks-word"),
    all = talksOf(v),
    count = (s: string) => all.filter(t => stateOf(t) === s).length,
    shown = all.filter(
      t => (which === "all" || stateOf(t) === which) && flat([t.name, t.channel, t.last].join(" ")).includes(flat(word))
    ),
    whole = which === "all" && !word;
  if (!v.needs.length)
    return (
      <Nothing
        act={
          <Button size="sm" variant="secondary" label="New need" data-cl2-newneed="" onClick={() => newNeed(v.name)} />
        }
      >
        No conversation yet
      </Nothing>
    );
  return (
    <div className="cl-stack">
      {all.length ? (
        <div className="cl-tools">
          <Which
            label="Which conversations"
            value={which}
            onChange={setWhich}
            list={[
              { id: "all", label: "All", n: all.length },
              { id: "turn", label: "Your turn", n: count("turn") },
              { id: "wait", label: "Waiting", n: count("wait") },
              { id: "closed", label: "Closed", n: count("closed") }
            ]}
          />
          <Find label="Find a conversation" value={word} onChange={setWord} />
        </div>
      ) : null}
      {v.needs.map(n => {
        const mine = shown.filter(t => t.need === n),
          turn = mine.filter(yourTurn).length;
        if (!whole && !mine.length) return null;
        return (
          <section key={v.X.needs.indexOf(n)}>
            <Small
              title={n.need}
              said={turn ? `${turn} ${turn === 1 ? "waits" : "wait"} for you` : mine.length || null}
              end={<Button size="sm" variant="ghost" label="Open the Inbox" onClick={() => openInbox(v, n)} />}
            />
            {mine.length ? (
              <Folded first={4}>
                {mine.map(t => (
                  <TalkItem key={t.id} v={v} t={t} />
                ))}
              </Folded>
            ) : (
              <Nothing>No conversation yet</Nothing>
            )}
          </section>
        );
      })}
      {!whole && !shown.length ? <Nothing>No conversation matches</Nothing> : null}
    </div>
  );
}
