/* "Launch": the need is made, saved, and its first search starts. It is said created once the store has it; until then the page says why
   it is not (save-line.tsx). */
import type { App } from "../../../../src/screen-types.ts";
import { AppStore } from "../store.ts";
import { lasting } from "../store-flush.ts";
import { create } from "./create.ts";
import { firstRun } from "./run.ts";
import { asked, draw, real, S, shown, sources } from "./state.ts";

export async function finish(K: App) {
  if (!sources().length) return K.toast("Pick at least one source");
  const n = create(),
    same = asked();
  if (real()) {
    S.saving = true;
    const wrote = await AppStore.flush();
    if (!wrote.ok && same()) {
      S.saveFail = wrote;
      draw();
    }
    const end = await lasting(wrote);
    /* another need was started meanwhile: the form is that one's */
    if (!same()) return end.ok ? K.toast(`${n.need} created and saved`) : undefined;
    Object.assign(S, { saving: false, saveFail: end.ok ? null : end });
    if (!end.ok) return draw();
  }
  K.toast(`${n.need} created and saved`);
  firstRun(K, n).then(() => {
    if (S.frun?.err) K.toast(`The first search stopped: ${S.frun.err}`);
  });
  /* who went to another page while the save was tried again stays there */
  if (shown()) K.go("o01-need");
}
