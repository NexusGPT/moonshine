/* Lines on their way into a table with cells: grey ones with a light that crosses them while they are waited for, and the way a new line
   fills in, cell after cell. Who asked for less motion sees both stand still. */
import { useRef } from "react";
import { calm } from "./carry.ts";
import "./coming.css";

/** how long after the last word of a run a line still counts as brought by it */
const AFTER = 6000;
/** the lines that fill in one after another; those of a wave after them come at once with the last */
const TURNS = 30;

/** The lines that came since the table was opened, each with its turn. Those that were there are not new; a line fills in once. */
export function useArrivals(ids: string[], on: boolean): ReadonlyMap<string, number> {
  const at = useRef<{ seen: Set<string>; fresh: Map<string, number>; last: number; ends: number } | null>(null),
    now = Date.now();
  at.current ??= { seen: new Set(ids), fresh: new Map(), last: 0, ends: 0 };
  const a = at.current;
  if (on) a.last = now;
  /* drawn again by a scroll, a line that filled in stands */
  if (a.fresh.size && now > a.ends) a.fresh = new Map();
  const came = ids.filter(id => !a.seen.has(id));
  for (const id of came) a.seen.add(id);
  if (came.length && now - a.last < AFTER && !calm()) {
    a.fresh = new Map(came.map((id, i) => [id, Math.min(i, TURNS)]));
    a.ends = now + 2400;
  }
  return a.fresh;
}

/** the grey bars of a cell have a few widths, so that they read as words */
const WIDE = [62, 44, 78, 52, 70, 38, 58];

export function Ghosts({ cols, left }: { cols: number; left: number }) {
  const n = Math.max(1, Math.min(left, 14));
  return Array.from({ length: n }, (_, i) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: grey lines, all the same
    <tr key={`ghost:${i}`} className="mt-soon" style={{ "--turn": i }}>
      <td className="mt-nm">
        <span>
          <i className="mt-round" />
          <i className="mt-grey" style={{ width: `${WIDE[i % WIDE.length]}%` }} />
        </span>
      </td>
      {Array.from({ length: cols }, (_, c) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: one cell for each column
        <td key={c}>
          <i className="mt-grey" style={{ width: `${WIDE[(i * 3 + c * 2) % WIDE.length]}%` }} />
        </td>
      ))}
      <td className="mt-z" />
    </tr>
  ));
}
