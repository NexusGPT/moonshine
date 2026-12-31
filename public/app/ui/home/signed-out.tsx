/* The accounts of the team that stopped, as Home warns of them: messages from one of them do not leave until its owner signs in again. */
import type { App } from "../../../../src/screen-types.ts";
import { Button } from "../../_kit/react/button.tsx";
import { CREW } from "../screen-team.ts";
import { accountsOf } from "../team/edits.ts";
import { AccountMark } from "../team/parts.tsx";
import "./signed-out.css";

/** each stopped account with the member it belongs to */
export const signedOut = (K: App) =>
  CREW.members(K).flatMap(m =>
    accountsOf(m)
      .filter(a => a.state === "bad")
      .map(a => ({ m, a }))
  );

export function SignedOut({ K, close }: { K: App; close: () => void }) {
  return (
    <ul className="so9">
      {signedOut(K).map(({ m, a }) => (
        <li key={`${m.i} ${a.name}`} data-hm-signedout={a.name}>
          <span className="so9-m">
            <AccountMark of={a} size={18} />
          </span>
          <span>
            <b>{`${a.name}, ${m.b.n}`}</b>
            <small>{a.detail}</small>
          </span>
          <Button
            small
            label={m.b.me ? "Sign in again" : "Open the member"}
            aria-label={`${m.b.me ? "Sign in again" : "Open the member"}: ${a.name}, ${m.b.n}`}
            onClick={() => {
              close();
              if (m.b.me) return K.go("o01-connections", "state=account");
              K.go("o01-team");
              CREW.open(m.i);
            }}
          />
        </li>
      ))}
    </ul>
  );
}
