/* The block editor of a need's Brief, put into an element of the page: the job text and, under it, any blocks the person adds. It edits
   the need's document in place; what it does not show (the criteria, the notes) it leaves as it is. */
import "./editor.css";
import "./attach.css";
import { O01NEEDDOC } from "../../need-doc.ts";
import { plainText } from "../plain.ts";
import { docFor, documentId, persist } from "../store.ts";
import { attach } from "./attach.ts";
import { grip } from "./grip.ts";
import { el$, hold, ic } from "./helpers.ts";
import { lines } from "./lines.ts";
import { slash } from "./slash.ts";
import type { Ctx, Ed, EvMap, Frame, Later } from "./types.ts";
import { typing } from "./typing.ts";

const SAVE_MS = 300;

export function mountEditor(host: HTMLElement, ctx: Ctx) {
  const id = documentId(ctx.need),
    d = docFor(id, ctx.need),
    ro = ctx.readOnly,
    cleanup: (() => void)[] = [],
    root = el$(
      `<div class="ned${ro ? " ned-ro" : ""}" data-ned><div class="ned-wrap"><div class="ned-card" data-ned-doc><div class="ned-dz" aria-hidden="true"><span>${ic("download")}Drop a file to add it here</span></div><div class="ned-notices" role="status" aria-live="polite"></div><div class="ned-list"></div><div class="ned-tail" data-ned-tail></div></div></div></div>`
    );
  host.replaceChildren(root);
  let due: ReturnType<typeof setTimeout> | undefined;
  const send = () => {
    if (!due) return;
    clearTimeout(due);
    due = undefined;
    void persist(id);
  };
  const frame: Frame = {
    ctx,
    ro,
    id,
    d,
    root,
    wrap: hold(root, ".ned-wrap"),
    card: hold(root, ".ned-card"),
    list: hold(root, ".ned-list"),
    notices: hold(root, ".ned-notices"),
    rows: new Map(),
    cleanup,
    on<K extends keyof EvMap>(t: EventTarget, ev: K, fn: (e: EvMap[K]) => void, o?: boolean | AddEventListenerOptions) {
      const heard = { handleEvent: fn };
      t.addEventListener(ev, heard, o);
      cleanup.push(() => t.removeEventListener(ev, heard, o));
    },
    touch() {
      ctx.typed(); /* at once: a page that leaves in the same moment keeps what was typed */
      clearTimeout(due);
      due = setTimeout(send, SAVE_MS);
    }
  };
  /* each part takes what the parts before it gave; what a later part gives stands as nothing until it is set, before any line is drawn */
  const later: Later = {
      slashCheck: () => {},
      menuKey: () => false,
      closeMenu: () => {},
      closeBm: () => {},
      bm: () => null,
      addFiles: () => {},
      pickFile: () => {},
      fillFile: () => {},
      fillRec: () => {}
    },
    base = Object.assign(frame, later),
    E: Ed = Object.assign(base, lines(base));
  Object.assign(E, slash(E));
  Object.assign(E, grip(E));
  Object.assign(
    E,
    attach(E, fid => void O01NEEDDOC.openFile(id, fid))
  );
  typing(E);
  E.on(window, "pagehide", send);
  E.on(document, "visibilitychange", () => {
    if (document.visibilityState === "hidden") send();
  });
  E.sync(false);
  /* a text that stands on the need alone (a request of the CRM) shows in the job block; the document takes it when a person types */
  const job = !plainText(d.blocks) && ctx.need.jobText ? root.querySelector<HTMLElement>(".ned-job") : null;
  if (job) {
    job.textContent = ctx.need.jobText ?? "";
    job.classList.remove("ned-empty");
  }
  return {
    destroy() {
      send();
      for (const off of cleanup.splice(0)) off();
      host.replaceChildren();
    }
  };
}
