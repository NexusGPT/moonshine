/* On a phone or a narrow window, Back closes the window, the sheet or the menu that lies on top, as its own cross or Escape does:
   the same question before typed words are lost, and nothing for one that may not be closed. One watch for the whole app, so no
   window has to say it itself. A panel that already says so (react/back.ts) is left to it. */
import { cover } from "./cover.ts";

const OVER = "dialog[open], [popover]:popover-open";
const MENU = "[role=menu], [role=dialog], [role=listbox]";

const isOver = (el: Element) =>
  el instanceof HTMLDialogElement || (!el.matches(".ms-over") && (el.matches(MENU) || !!el.querySelector(MENU)));

function dismiss(el: HTMLElement) {
  const cross = el.matches("dialog")
    ? el.querySelector<HTMLButtonElement>('button[aria-label="Close"], button[aria-label="Close dialog"]')
    : null;
  if (cross) return cross.click();
  const from = el.contains(document.activeElement) ? document.activeElement : el;
  from?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
}

export function watchWindows() {
  const narrow = matchMedia("(max-width: 1023px)");
  const held = new Map<Element, () => void>();
  const hold = (el: HTMLElement) => {
    const close = () => {
      /* it takes its place again first: one that stays open (it asks something, or may not be closed) keeps Back */
      held.set(el, cover(close));
      dismiss(el);
    };
    held.set(el, cover(close));
  };
  const sync = () => {
    const now = new Set([...document.querySelectorAll<HTMLElement>(OVER)].filter(isOver));
    for (const [el, off] of held)
      if (!(el instanceof HTMLElement && now.has(el))) {
        held.delete(el);
        off();
      }
    if (narrow.matches) for (const el of now) if (!held.has(el)) hold(el);
  };
  new MutationObserver(sync).observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["open"]
  });
  /* a popup opens without a change of the page's tree, and its event does not bubble */
  document.addEventListener("toggle", sync, true);
}
