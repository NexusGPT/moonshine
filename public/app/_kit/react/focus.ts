/* Where the focus may go inside a popup or a panel: Tab walks its controls and never leaves it. */
const CONTROLS =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** the control Tab goes to from `at` when it would otherwise leave: the first after the last, the last before the first. -1 when the
    browser's own next one stays inside */
export function wrapped(at: number, count: number, back: boolean) {
  if (!count) return -1;
  if (at < 0) return back ? count - 1 : 0;
  if (back) return at === 0 ? count - 1 : -1;
  return at === count - 1 ? 0 : -1;
}

/** keeps a Tab inside `box` */
export function holdTab(box: HTMLElement, e: { shiftKey: boolean; preventDefault: () => void }) {
  const all = [...box.querySelectorAll<HTMLElement>(CONTROLS)].filter(
      el => el.tabIndex >= 0 && el.getClientRects().length > 0
    ),
    at = all.indexOf(document.activeElement instanceof HTMLElement ? document.activeElement : box),
    to = wrapped(at, all.length, e.shiftKey);
  if (to < 0) return;
  e.preventDefault();
  all[to].focus();
}
