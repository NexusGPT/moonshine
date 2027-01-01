/* The team's table: each member's needs and their week, as the Members page reads them, with the team's totals at the
   foot. A narrow tile shows the columns that fit; which ones come first is chosen in Edit. */
import { useLayoutEffect, useRef, useState } from "react";
import { Face } from "../../_kit/react/kit.tsx";
import { APPWORDS } from "../words.ts";
import { type Facts, type Mate, membersOf, type NeedFact } from "./facts.ts";
import type { Page } from "./query.ts";

const NAME = 130,
  EACH = 84;

type Column = {
  id: string;
  /** whether it counts what is true now or this week */
  group?: "Now" | "This week";
  head(): string;
  of(line: Line): string | number;
  tip?(line: Line): string;
  /** drawn with a bar under it: the share it fills, or null for no bar */
  bar?(line: Line, best: number): number | null;
};
type Line = {
  name: string;
  /** the line of the whole team */
  all?: boolean;
  needs: number;
  selected: number;
  waiting: number;
  met: number;
  week: Pick<Mate, "sends" | "today" | "dayLimit" | "replies" | "interviews" | "target" | "last">;
};

export const COLUMNS: Column[] = [
  { id: "needs", group: "Now", head: () => "Needs", of: l => l.needs },
  { id: "selected", group: "Now", head: () => APPWORDS.stage(1), of: l => l.selected },
  {
    id: "waiting",
    group: "Now",
    head: () => "Waiting",
    of: l => l.waiting,
    tip: () => "Conversations that wait on anyone of the team"
  },
  { id: "met", group: "Now", head: () => "Interviews", of: l => l.met, bar: (l, best) => l.met / best },
  {
    id: "replies",
    group: "Now",
    head: () => "Replies",
    of: l => l.week.replies,
    bar: (l, best) => l.week.replies / best
  },
  {
    id: "sends",
    group: "This week",
    head: () => "Messages",
    of: l => l.week.sends,
    tip: l =>
      l.week.dayLimit ? `This week. Today ${l.week.today} of ${l.week.dayLimit}, the daily limit` : "This week"
  },
  {
    id: "week",
    group: "This week",
    head: () => "Target",
    of: l => (l.week.target ? `${l.week.interviews} of ${l.week.target}` : l.week.interviews),
    /* the member's own target, not the best of the team; none set, no bar */
    bar: l => (l.week.target ? Math.min(1, l.week.interviews / l.week.target) : null),
    tip: () => "Interviews this week against the weekly target"
  },
  { id: "last", head: () => "Last active", of: l => l.week.last || (l.all ? "" : "–") }
];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map(w => w[0] ?? "")
    .join("")
    .slice(0, 2)
    .toUpperCase();

/** How high the tile stands, in pixels, for a team of that many: its head, the column names, a line each and the team's. */
export const teamHeight = (members: number) => 104 + 34 * (members + 1);

const total = (l: number[]) => l.reduce((a, v) => a + v, 0);
const count = (F: Facts, needs: NeedFact[]) => ({
  needs: needs.length,
  selected: total(needs.map(f => f.cum[1])),
  waiting: F.waiting.filter(n => n && needs.includes(n)).length,
  met: total(needs.map(f => f.cum[4]))
});

/** A line per member and the team's: a need two members share counts in each line and once in the total. */
export function teamLines(F: Facts, page: Page) {
  const needs = F.needs.filter(f => (!page.client || f.client === page.client) && (!page.need || f.key === page.need));
  const lines: Line[] = F.team.map(b => ({
    name: b.n,
    ...count(
      F,
      needs.filter(f => membersOf(F, f.key).includes(b.n))
    ),
    week: b
  }));
  /* a lead has every need, so their week is the team's */
  const lead = F.team.find(b => b.lead);
  const team: Line = {
    name: "Team",
    all: true,
    ...count(F, needs),
    week: {
      sends: total(F.team.map(b => b.sends)),
      today: total(F.team.map(b => b.today)),
      dayLimit: 0,
      replies: lead ? lead.replies : total(F.team.map(b => b.replies)),
      interviews: lead ? lead.interviews : total(F.team.map(b => b.interviews)),
      target: total(F.team.map(b => b.target)),
      last: ""
    }
  };
  return { lines, team };
}

export function TeamTable({ F, page, cols }: { F: Facts; page: Page; cols?: string[] }) {
  const box = useRef<HTMLDivElement>(null),
    [wide, setWide] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setWide(el.clientWidth);
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  const chosen = cols?.length ? COLUMNS.filter(c => cols.includes(c.id)) : COLUMNS,
    shown = chosen.slice(0, Math.max(1, Math.floor((wide - NAME) / EACH))),
    { lines, team } = teamLines(F, page);
  /* the columns of one group stand side by side: one name over each run of them */
  const groups = shown.reduce<{ name: string; span: number }[]>((all, c) => {
    const last = all[all.length - 1],
      name = c.group ?? "";
    if (last && last.name === name) last.span++;
    else all.push({ name, span: 1 });
    return all;
  }, []);
  const best: { [id: string]: number } = {
    met: Math.max(1, ...lines.map(l => l.met)),
    replies: Math.max(1, ...lines.map(l => l.week.replies))
  };
  const bar = (c: Column, l: Line) => {
    const filled = l.all ? null : (c.bar?.(l, best[c.id] ?? 1) ?? null);
    return filled == null ? null : (
      <u>
        <i style={{ width: `${filled * 100}%` }} />
      </u>
    );
  };
  const cells = (l: Line) =>
    shown.map(c => (
      <td key={c.id} data-col={c.id} data-tip={c.tip?.(l)}>
        {c.of(l)}
        {bar(c, l)}
      </td>
    ));
  return (
    <div ref={box} className="tb wd tm9" style={{ "--r": lines.length + 2 }}>
      <table>
        <thead>
          <tr className="gr8">
            <th />
            {groups.map(g => (
              <th key={g.name} colSpan={g.span}>
                {g.name}
              </th>
            ))}
          </tr>
          <tr>
            <th />
            {shown.map(c => (
              <th key={c.id}>{c.head()}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {lines.map(l => (
            <tr key={l.name}>
              <td>
                <span className="who9">
                  <Face who={{ n: l.name, i: initials(l.name) }} size={20} />
                  {l.name}
                </span>
              </td>
              {cells(l)}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td>{team.name}</td>
            {cells(team)}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
