/* The Members and Rules of contact tabs of Settings, and beside them the panel of a member or of a person who is ruled out.
   screen-team.ts holds the state and the rules. */
import "../say/index.ts";
import { useEffect } from "react";
import type { ScreenView } from "../../../../src/screen-types.ts";
import { Button } from "../../_kit/react/button.tsx";
import { Head, plus } from "../../_kit/react/page.tsx";
import { CREW } from "../screen-team.ts";
import { Settings } from "../settings/shell.tsx";
import { teamCalled } from "../shell/who.ts";
import { APPWORDS } from "../words.ts";
import { Invite } from "./invite.tsx";
import { MemberPanel, Question } from "./member.tsx";
import { Members } from "./members.tsx";
import { Rename } from "./rename.tsx";
import { RuledOut, Rules } from "./rules.tsx";
import "./team.css";

const Team: ScreenView = ({ K, state }) => {
  CREW.follow(K, state);
  const { ui } = CREW,
    ms = CREW.members(K),
    m = ui.sel == null ? null : ms[ui.sel],
    { name, lead } = CREW.head(K, ms),
    rules = ui.tab === "rules",
    canInvite = !CREW.signedIn() || CREW.leads();
  /* a member opened by the address is closed when another tab is picked */
  useEffect(
    () => () => {
      CREW.ui.sel = null;
    },
    []
  );
  return (
    <Settings K={K} tab={rules ? "rules" : "members"}>
      <div className="o01cw">
        {rules ? (
          <>
            <Head className="st-h" title="Rules of contact" said="For the whole team" />
            <Rules K={K} ms={ms} />
          </>
        ) : (
          <>
            <Head
              className="st-h"
              title={<span data-say="team:team">{!name ? "Your team" : teamCalled(name)}</span>}
              said={[plus(ms.length, "person", "people"), lead ? `${APPWORDS.role("lead")} ${lead}` : ""]
                .filter(Boolean)
                .join(" · ")}
            >
              {CREW.leads() ? <Rename K={K} name={name} /> : null}
              {canInvite ? (
                <Button
                  kind="dark"
                  small
                  icon="user-plus"
                  label="Invite"
                  aria-label="Invite a member"
                  data-tm-invite=""
                  data-say="team:invite"
                />
              ) : null}
            </Head>
            <Members K={K} ms={ms} />
          </>
        )}
        {m && !rules ? <MemberPanel K={K} m={m} ms={ms} /> : null}
        {rules && ui.ro != null ? <RuledOut key={ui.ro} K={K} ms={ms} /> : null}
        <Invite K={K} ms={ms} />
        <Question />
      </div>
    </Settings>
  );
};

export default Team;
