/* The person opened from a line of the People table (or of another page's list): the one panel of the app (../person/panel.tsx). A line of
   the CRM copy that the app does not hold yet is added to it first. */
import { useEffect } from "react";
import type { App } from "../../../../src/screen-types.ts";
import type { CopyOf } from "../copying.tsx";
import { PersonPanel as Panel } from "../person/panel.tsx";
import type { Id } from "../table/model.ts";
import { personOf } from "./actions.ts";
import { byRecord, CP } from "./copy.ts";
import { openPlace, Q, table } from "./members.ts";
import { at, beside, open, order, walk } from "./state.ts";
import type { Row } from "./types.ts";

/** the line whose person is open; one that left the list is still read from what the app holds */
export function openRow(K: App): Row | null {
  if (Q.open == null) return null;
  const place = openPlace();
  if (place != null) return K.P[place] ? { id: place, p: K.P[place] } : null;
  const id = String(Q.open),
    line = beside.record?.person ?? CP.byId.get(id);
  return { id, line, p: byRecord(K).get(id) };
}

/** `way`: the list of another page the person was opened from; else the People table */
type Way = { ids: Id[]; walk: (by: number) => void; close: () => void; list: CopyOf };
export function PersonPanel({ K, r, way }: { K: App; r: Row; way?: Way }) {
  const full = beside.record?.person,
    ids = way?.ids ?? order(),
    id = String(r.id);
  useEffect(() => {
    if (!r.p && personOf(K, id, full)) K.redraw();
  }, [K, r.p, id, full]);
  if (!r.p) return null;
  return (
    <Panel
      K={K}
      person={r.p}
      onClose={way?.close ?? (() => open(null))}
      nav={{
        at: way ? ids.indexOf(r.id) : at(ids),
        of: way ? ids.length : Math.max(ids.length, table().look().found),
        by: way?.walk ?? walk
      }}
    />
  );
}
