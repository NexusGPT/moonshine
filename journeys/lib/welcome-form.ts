/* What a click test does with the Welcome page's form: its fields, a focus mark, a planted answer, the entrance. */
type Page = import("@playwright/test").Page;
type Locator = import("@playwright/test").Locator;

// the left half's entrance: its animations, by name
const ENTRANCE = ["in"];

/** The names of the fields of Welcome's form, in order. */
export const fieldNames = (p: Page) => p.locator("#f input").evaluateAll(es => es.map(e => e.getAttribute("name")));

/** The element has a visible focus mark (a ring or an outline). */
export const marked = (l: Locator) =>
  l.evaluate(e => {
    const cs = getComputedStyle(e);
    return cs.boxShadow !== "none" || (cs.outlineStyle !== "none" && cs.outlineWidth !== "0px");
  });

/** A planted answer: every request to a matching path gets this status, body and headers. */
export const plantAnswer = (
  p: Page,
  re: RegExp,
  status: number,
  body: object,
  headers: { [name: string]: string } = {}
) =>
  p.route(
    u => re.test(u.pathname),
    r => r.fulfill({ status, contentType: "application/json", headers, body: JSON.stringify(body) })
  );

/** The play states of the left half's entrance animations. */
export const entrance = (p: Page) =>
  p.evaluate(
    names =>
      [...(document.querySelector(".l")?.getAnimations({ subtree: true }) ?? [])]
        .filter(a => a instanceof CSSAnimation && names.includes(a.animationName))
        .map(a => a.playState),
    ENTRANCE
  );
