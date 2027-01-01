/* Whether what a page draws fits in what is seen of it, for the journeys that open a window at several sizes. */

type Page = import("@playwright/test").Page;

/** How far the page scrolls sideways. */
export const sideways = (p: Page) =>
  p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** The parts of a window that stand outside what is seen of it with nothing scrolled, and how far it would scroll. */
export const cut = (p: Page) =>
  p.locator("[data-ck-veil] .ck-card").evaluate(card => {
    const c = card.getBoundingClientRect();
    const parts = [...card.querySelectorAll(".ck-step:last-child, input, .ck-test")];
    const out = parts.filter(e => {
      const r = e.getBoundingClientRect();
      return r.height === 0 || r.top < Math.max(c.top, 0) || r.bottom > Math.min(c.bottom, innerHeight);
    });
    return { seen: parts.length, out: out.map(e => e.className), scrolls: card.scrollHeight - card.clientHeight };
  });
