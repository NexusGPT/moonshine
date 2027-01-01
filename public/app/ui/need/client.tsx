/* The window that makes a new client for a need: its name, team, contact and place, kept in Moonshine only. */

import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useState } from "react";
import type { Need } from "../../../../src/screen-types.ts";
import { Window } from "../../_kit/react/window.tsx";
import { O01NEEDPAGE as P } from "../screen-need.ts";
import { APPBRAND } from "../words.ts";
import { saveFact, setClient } from "./facts.ts";
import type { PartOf } from "./parts.tsx";
import { clientNames } from "./requests.ts";

export function NewClient({ K, n, first = "", close }: { K: PartOf["K"]; n: Need; first?: string; close: () => void }) {
  const X = P.data(K),
    [v, setV] = useState({ name: first, team: "", contact: "", place: "" }),
    name = v.name.trim(),
    known =
      name.length >= 3 &&
      [...X.needs.map(x => x.client), ...clientNames(X)].some(c => c?.toLowerCase() === name.toLowerCase()),
    create = () => {
      if (!name) return;
      setClient(X, n, name, v.team.trim());
      if (v.contact.trim()) saveFact(X, n, "contact", v.contact);
      if (v.place.trim()) saveFact(X, n, "place", v.place);
      close();
      P.again(K);
    },
    field = (id: keyof typeof v, label: string, placeholder?: string) => (
      <TextInput
        label={label}
        placeholder={placeholder}
        value={v[id]}
        onChange={x => setV({ ...v, [id]: x })}
        onEnter={create}
        hasAutoFocus={id === "name"}
        {...{ [`data-s-ncl-${id}`]: "" }}
      />
    );
  return (
    <Window
      title="New client"
      sub={`Saved in ${APPBRAND.name} only`}
      width={440}
      purpose="form"
      onClose={close}
      data-s-clpop=""
      footer={
        <span className="ms-end">
          <Button variant="secondary" label="Cancel" onClick={close} />
          <Button variant="primary" label="Create the client" isDisabled={!name} data-s-ncl-ok="" onClick={create} />
        </span>
      }
    >
      <div className="nd-form">
        {field("name", "Client name")}
        {known ? (
          <small data-s-nclbo="">A client with this name exists already. {APPBRAND.name} links the two.</small>
        ) : null}
        {field("team", "Team of the client", "Team or department")}
        {field("contact", "Contact person", "Name or role")}
        {field("place", "Place", "City")}
      </div>
    </Window>
  );
}
