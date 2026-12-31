/* The name of the team, changed by its team lead. */
import { useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import type { App } from "../../../../src/screen-types.ts";
import { Icon } from "../../_kit/react/kit.tsx";
import { Window } from "../../_kit/react/window.tsx";
import { O01ME } from "../data.ts";
import { O01TLIST } from "../team-list.ts";

export function Rename({ K, name }: { K: App; name: string }) {
  const [typed, setTyped] = useState<string | null>(null),
    [busy, setBusy] = useState(false),
    [no, setNo] = useState<string | null>(null),
    to = (typed ?? "").trim(),
    ready = !!to && to !== name;
  const close = () => {
    setTyped(null);
    setNo(null);
  };
  const save = async () => {
    if (!ready || busy) return;
    setBusy(true);
    const refused = await O01TLIST.rename("rename-team", to);
    setBusy(false);
    setNo(refused);
    if (refused) return;
    /* the side bar shows the team of the CRM when the CRM names one */
    if (O01ME.team === name) Object.assign(O01ME, { team: to });
    K.redraw();
    K.toast("The team's name is saved");
    close();
  };
  return (
    <>
      <Button
        variant="ghost"
        isIconOnly
        size="sm"
        label="Rename the team"
        icon={<Icon name="pencil" />}
        onClick={() => setTyped(name)}
        data-tm-rename=""
      />
      {typed == null ? null : (
        <Window
          title="Rename the team"
          width={440}
          purpose="form"
          onClose={close}
          data-tm-rename-form=""
          footer={
            <span className="ms-end">
              <Button variant="secondary" label="Cancel" onClick={close} />
              <Button variant="primary" label="Save" isDisabled={!ready} isLoading={busy} onClick={save} />
            </span>
          }
        >
          <TextInput
            label="Team name"
            hasAutoFocus
            value={typed}
            status={no ? { type: "error", message: no } : undefined}
            onChange={setTyped}
            onEnter={save}
          />
        </Window>
      )}
    </>
  );
}
