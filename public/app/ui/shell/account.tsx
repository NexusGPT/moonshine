/* The person at the foot of the menu: a button that opens the account, the settings, the demo and the way out above it. With no
   session (a test opening, the store off) there is no account and no way out. */

import { show } from "./frame.ts";
import { DropdownMenu, DropdownMenuItem } from "@astryxdesign/core/DropdownMenu";
import { useEffect, useRef, useState } from "react";
import type { App } from "../../../../src/screen-types.ts";
import { Hit } from "../../_kit/react/button.tsx";
import { Icon } from "../../_kit/react/kit.tsx";
import { DEMO_URL } from "../demo.ts";
import { ON_SITE } from "../on-site.ts";
import { data } from "../search/state.ts";
import { AppStore } from "../store.ts";
import { MyAccount } from "./account-window.tsx";
import { signOut } from "./sign-out.ts";
import { who } from "./who.ts";

export function Account({ K, wide, rail }: { K: App; wide?: boolean; rail?: boolean }) {
  const { name, sub } = who(K, data(K).real),
    [open, setOpen] = useState(false),
    [step, setStep] = useState<"" | "going" | "unsaved">(""),
    [mine, setMine] = useState(false),
    first = useRef<HTMLDivElement>(null),
    signedIn = AppStore && !AppStore.off ? AppStore.me() : null;
  /* the menu says something new: the focus goes to its first line */
  useEffect(() => {
    if (step) first.current?.focus();
  }, [step]);
  const chip = (
    <>
      <span className="av self" data-me-ini="">
        {(name[0] ?? "?").toUpperCase()}
      </span>
      <span className="t">
        <b data-me-name="">{name}</b>
        {/* the role alone: the team is in the hint. Not data-me-sub, which data.ts would overwrite with role and team */}
        <small data-me-role="" title={sub}>
          {sub.split(" · ")[0]}
        </small>
      </span>
    </>
  );
  const leave = async (force: boolean) => {
    setStep("going");
    const how = await signOut(force);
    if (how === "left") return;
    setStep(how === "unsaved" ? "unsaved" : "");
    if (how === "failed") {
      setOpen(false);
      K.toast("Sign-out did not work. Try again.");
    }
  };
  const menu = (
    <DropdownMenu
      className="me-menu"
      placement="above"
      menuWidth={wide ? undefined : 220}
      isMenuOpen={open}
      onOpenChange={on => {
        if (step === "going") return;
        setOpen(on);
        if (!on) setStep("");
      }}
      header={
        step === "unsaved" ? (
          <div className="me-mh">
            <span className="ns" role="alert">
              A change is not saved yet.
            </span>
          </div>
        ) : undefined
      }
      renderTrigger={trigger => (
        <Hit
          {...trigger}
          label={`Account of ${name}`}
          className="me"
          data-me-menu=""
          data-tip={rail && !open ? name : undefined}
          data-tip-side="right"
        >
          {chip}
          <Icon name="chevrons-up-down" className="me-up" />
        </Hit>
      )}
    >
      {step === "going" ? (
        <DropdownMenuItem
          ref={first}
          icon={<Icon name="loader-circle" className="spin" />}
          label="Signing out"
          hasCloseOnSelect={false}
          aria-busy
          data-me-going=""
        />
      ) : step === "unsaved" ? (
        <>
          <DropdownMenuItem ref={first} label="Stay" data-me-stay="" />
          <DropdownMenuItem
            label="Sign out anyway"
            hasCloseOnSelect={false}
            onClick={() => leave(true)}
            data-me-anyway=""
          />
        </>
      ) : (
        <>
          {signedIn ? (
            <DropdownMenuItem
              icon={<Icon name="user-round" />}
              label="Account"
              data-tip={signedIn.email}
              data-tip-side="right"
              onClick={() => setMine(true)}
              data-me-mine=""
            />
          ) : null}
          <DropdownMenuItem
            icon={<Icon name="settings" />}
            label="Settings"
            onClick={() => K.go("o01-connections")}
            data-me-settings=""
          />
          <DropdownMenuItem
            icon={<Icon name="keyboard" />}
            label="Keyboard shortcuts"
            onClick={() => show({ help: true })}
            data-me-keys=""
          />
          <DropdownMenuItem
            icon={<Icon name="flask-conical" />}
            label={ON_SITE ? "Start the demo again" : "Explore the demo"}
            href={DEMO_URL}
            data-me-demo=""
          />
          {signedIn ? (
            <>
              <hr className="me-hr" />
              <DropdownMenuItem
                icon={<Icon name="log-out" />}
                label="Sign out"
                hasCloseOnSelect={false}
                onClick={() => leave(false)}
                data-me-out=""
              />
            </>
          ) : null}
        </>
      )}
    </DropdownMenu>
  );
  return (
    <>
      {menu}
      {mine ? <MyAccount K={K} onClose={() => setMine(false)} /> : null}
    </>
  );
}
