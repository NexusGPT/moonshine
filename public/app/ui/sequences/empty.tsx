/* What an empty view of this screen says, when nothing but the view itself narrows it. With a search or a filter of the person's
   own, the table's shared words say which one to drop. */
import type { Model } from "../table/model.ts";

export function emptyWords<R>(T: Model<R>, words: { [view: string]: string }) {
  const said = words[T.state.view];
  return said && !T.state.q && T.state.f.every(f => T.ofView(f)) ? (
    <div className="mt-empty" data-t-none="">
      <b>{said}</b>
    </div>
  ) : undefined;
}
