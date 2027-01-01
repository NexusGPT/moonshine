// Which steps of a sequence keep their place. What left is kept by the step's number, as are the queue's marks, so a step added,
// dragged or removed before one of those would send a message again or move a mark to another one. The page refuses it and the
// server refuses the save (server/app/routes/v3/state.ts).

export type PlaceRun = {
  steps?: { [step: string]: unknown };
  held?: unknown;
  at?: { step?: unknown };
  ok?: { step?: unknown };
};
export type PlaceStep = { ch?: unknown; b?: unknown; subj?: unknown };

const isRun = (x: unknown): x is PlaceRun => !!x && typeof x === "object";

/** the last step that left to somebody, or is held or moved for somebody; -1 when none is */
export function keptUpTo(runs: { [person: string]: unknown } | null | undefined): number {
  let kept = -1;
  for (const run of Object.values(runs ?? {}).filter(isRun)) {
    const done = Object.keys(run.steps ?? {}).map(Number);
    /* a held step is the next one, after those that have a record */
    const marks = [...done, Number(run.at?.step ?? -1), Number(run.ok?.step ?? -1), run.held ? done.length : -1];
    kept = Math.max(kept, ...marks.filter(Number.isFinite));
  }
  return kept;
}

/** whether a save moves a step that keeps its place. The words of such a step may change: what is refused is another step
    coming to stand where it stood. */
export function placesMoved(was: PlaceStep[], now: PlaceStep[], kept: number) {
  const word = (x: PlaceStep | undefined) => (x ? JSON.stringify([x.ch, x.b, x.subj ?? ""]) : ""),
    before = was.map(word),
    after = now.map(word);
  return before.slice(0, kept + 1).some((one, i) => {
    const here = after[i];
    return one !== here && (here === undefined || after.includes(one) || before.includes(here));
  });
}
