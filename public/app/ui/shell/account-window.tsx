/* The window of the signed-in person's own account, from the account menu. */

import { Button } from "@astryxdesign/core/Button";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useState } from "react";
import type { App } from "../../../../src/screen-types.ts";
import { Window } from "../../_kit/react/window.tsx";
import { O01ME } from "../data.ts";
import { data } from "../search/state.ts";
import { ownPassword, saveName, savePassword } from "./account-save.ts";

const wrong = (message: string | null | undefined) => (message ? { type: "error" as const, message } : undefined);

export function MyAccount({ K, onClose }: { K: App; onClose: () => void }) {
  const [name, setName] = useState(O01ME.name),
    [now, setNow] = useState(""),
    [next, setNext] = useState(""),
    [again, setAgain] = useState(""),
    [busy, setBusy] = useState(false),
    [no, setNo] = useState<{ name?: string | null; password?: string | null }>({}),
    fromCrm = !!data(K).teamMe(),
    renamed = name.trim() !== O01ME.name,
    password = !!(now || next || again),
    ready = !!name.trim() && (renamed || password) && (!password || (!!now && !!next && next === again));
  const save = async () => {
    if (!ready || busy) return;
    setBusy(true);
    /* the password first: a wrong one saves nothing, so nothing is kept unsaid */
    const noPassword = password ? await savePassword(now, next) : null,
      noName = renamed && !noPassword ? await saveName(K, name.trim()) : null;
    setBusy(false);
    setNo({ name: noName, password: noPassword });
    if (noPassword) return;
    if (password) for (const empty of [setNow, setNext, setAgain]) empty("");
    if (password || !noName) K.toast(password ? "Saved. You are signed out everywhere else." : "Your name is saved");
    if (noName) return;
    onClose();
  };
  return (
    <Window
      title="Your account"
      width={440}
      purpose="form"
      onClose={onClose}
      data-me-account=""
      footer={
        <span className="ms-end">
          <Button variant="secondary" label="Cancel" onClick={onClose} />
          <Button variant="primary" label="Save" isDisabled={!ready} isLoading={busy} onClick={save} />
        </span>
      }
    >
      <FormLayout>
        <TextInput
          label="Name"
          description={fromCrm ? "Your name comes from the CRM. Change it there." : undefined}
          isReadOnly={fromCrm}
          autoComplete="name"
          value={name}
          status={wrong(no.name)}
          onChange={setName}
          onEnter={save}
        />
        {ownPassword() ? (
          <>
            <TextInput
              type="password"
              label="Current password"
              description="Only to change your password"
              autoComplete="current-password"
              value={now}
              status={wrong(no.password)}
              onChange={setNow}
              onEnter={save}
            />
            <TextInput
              type="password"
              label="New password"
              description="At least 10 characters. It signs you out everywhere else."
              autoComplete="new-password"
              value={next}
              onChange={setNext}
              onEnter={save}
            />
            <TextInput
              type="password"
              label="New password again"
              autoComplete="new-password"
              value={again}
              status={wrong(again.length >= next.length && again !== next ? "Not the same as the new password" : null)}
              onChange={setAgain}
              onEnter={save}
            />
          </>
        ) : null}
      </FormLayout>
    </Window>
  );
}
