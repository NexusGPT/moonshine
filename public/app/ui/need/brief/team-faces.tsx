/* The faces of the client's team beside "Team": the contacts of the CRM copy of that department. None, or no copy: nothing. */

import { Avatar } from "@astryxdesign/core/Avatar";
import { AvatarGroup } from "@astryxdesign/core/AvatarGroup";
import { useEffect, useState } from "react";
import { flat, teamSaid } from "../../client/record.ts";
import type { ClientAnswer, Contact } from "../../client/types.ts";
import { O01COPY } from "../../copy.ts";

const SHOWN = 4;

export function TeamFaces({ client, team }: { client: string; team: string }) {
  const [found, setFound] = useState<Contact[]>([]);
  useEffect(() => {
    let on = true;
    setFound([]);
    O01COPY?.client({ name: client }).then((a: ClientAnswer | null) => {
      if (on && a?.client)
        setFound(a.contacts.filter(c => !c.removedAt && flat(teamSaid(c.department)) === flat(team)));
    });
    return () => {
      on = false;
    };
  }, [client, team]);
  if (!found.length) return null;
  return (
    <span className="nd-br-faces" data-s-team-faces="">
      <AvatarGroup size={20} aria-label={found.map(c => c.name ?? "").join(", ")}>
        {found.slice(0, SHOWN).map(c => (
          <Avatar key={c.id} name={c.name ?? ""} size={20} />
        ))}
      </AvatarGroup>
    </span>
  );
}
