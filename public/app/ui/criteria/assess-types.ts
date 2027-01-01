/* What the assessment list and sheet is given and what it says back. New need, the page of a need and the Criteria screen share it. */

export type Kind9 = "must" | "important" | "nice" | "ask";
/** one written level of a scored criterion: s is 1 to 10 points, t what a profile shows */
export type Level9 = { s: number; t: string };
export type Criterion9 = {
  id: string;
  name: string;
  what: string;
  kind: Kind9;
  /** percent; the scored ones total 100, which the caller keeps */
  weight: number;
  /** ask on a call, and a no fails */
  callMust?: boolean;
  /** the written levels, highest points first; absent: none written */
  levels?: Level9[];
  /** how many people read at each level, in the order of `levels`; absent: nobody was read */
  counts?: number[];
  /** where it comes from, said under the card */
  quote?: string;
  /** one more thing to say of it, as whether the search asks for it */
  said?: string;
};
export type Person9 = {
  id: string;
  name: string;
  /** null while the AI has not read the person */
  score: number | null;
  /** the score as it stands, when a change not yet saved gives another */
  was?: number | null;
  /** their face as the app draws it (photo, else initials); absent: initials */
  face?: import("react").ReactNode;
  /** the first must-have the person misses: "no" the profile says otherwise, "unsure" it says nothing */
  miss?: { kind: "no" | "unsure"; name: string };
};
export type AssessProps = {
  items: Criterion9[];
  onEdit: (id: string, change: { name?: string; what?: string }) => void;
  onKind: (id: string, kind: Kind9) => void;
  onCallMust: (id: string, on: boolean) => void;
  onWeight: (id: string, percent: number) => void;
  onLevels: (id: string, levels: Level9[]) => void;
  onRemove: (id: string) => void;
  onAdd: (kind: Kind9) => void;
  saved: (id: string) => boolean;
  onSave: (id: string) => void;
  /** opens the caller's own window for one criterion */
  onWindow?: (id: string) => void;
  /** the people beside the list; absent: no column */
  people?: Person9[];
  /** the line that is selected, when the caller holds it */
  picked?: string;
  onPick?: (id: string) => void;
  /** buttons at the right of the title */
  actions?: import("react").ReactNode;
  /** writes a criterion from the empty state; absent: the sheet only says there is none */
  onWrite?: (name: string, kind: Kind9, what?: string) => void;
  /** the sheet stands in a window that has its own head */
  headless?: boolean;
  /** in the place of the title, at the left of the head */
  lead?: import("react").ReactNode;
  /** opens how the score of a person is computed */
  /** when the weights were calibrated, and whose they are */
  weighed?: { word: string; tip: string } | null;
  onScore?: (personId: string) => void;
  /** nothing can be changed: the need runs and Edit was not pressed */
  readOnly?: boolean;
  /** what a change not yet saved does, above the columns */
  effect?: import("react").ReactNode;
};

export const KINDS: { id: Kind9; label: string; icon: string }[] = [
  { id: "must", label: "Must have", icon: "shield-check" },
  { id: "important", label: "Important", icon: "chevrons-up" },
  { id: "nice", label: "Nice to have", icon: "star" },
  { id: "ask", label: "Ask on a call", icon: "phone" }
];
export const kindOf = (id: string): Kind9 => KINDS.find(k => k.id === id)?.id ?? "nice";
export const iconOf = (kind: Kind9) => KINDS.find(k => k.id === kind)?.icon ?? "star";
export const scores = (c: Criterion9) => c.kind === "important" || c.kind === "nice";

/** the levels in their order: highest points first, no two alike */
export const ordered = (levels: Level9[]) => [...levels].sort((a, b) => b.s - a.s);
/** the points a level may move between: it stays between its two neighbours */
export const limits = (levels: Level9[], i: number): [number, number] => [
  (levels[i + 1]?.s ?? 0) + 1,
  (levels[i - 1]?.s ?? 11) - 1
];
/** the level a reading of 0 to 10 stands at: the highest one it reaches, else the lowest */
export const levelAt = (levels: Level9[], v: number) => {
  const i = levels.findIndex(l => v >= l.s);
  return i < 0 ? levels.length - 1 : i;
};
