/* The page moves to a React screen whose code is still being read: the screen before stays, and draw says so, so the bar
   on top stays with it. A click there would else count as a click on the wrong screen. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

const { window } = new JSDOM(`<!doctype html><div id="view"></div>`, { url: "http://localhost/" });
for (const name of ["window", "document", "navigator", "HTMLElement", "Element", "Node"])
  Object.defineProperty(globalThis, name, { value: name === "window" ? window : window[name], configurable: true });

const { liveScreen } = await import("./live-screen.ts");

test("draw answers false until the code of the screen is read, then true", async () => {
  const live = liveScreen(),
    K = Object.create(null),
    screen = { default: () => "The need" };
  let read = (_: typeof screen) => {};
  const code = new Promise<typeof screen>(ok => {
      read = ok;
    }),
    load = () => code;
  K.S = { view: "o01-need", state: "loaded" };
  const drawn = new Promise<boolean>(ok => {
    K.redraw = () => ok(live.draw(K, load));
  });

  assert.equal(live.draw(K, load), false);
  assert.equal(window.document.body.dataset.cur, undefined, "the screen before is still the one on the page");

  read(screen);
  assert.equal(await drawn, true);
  assert.equal(window.document.body.dataset.cur, "o01-need");
  live.close();
});

test("the first draw shows Opening the screen until the chunk arrives", async () => {
  const live = liveScreen(),
    K = Object.create(null),
    screen = { default: () => "The need" };
  let read = (_: typeof screen) => {};
  const code = new Promise<typeof screen>(ok => {
      read = ok;
    }),
    load = () => code;
  K.S = { view: "o01-need", state: "loaded" };
  const drawn = new Promise<boolean>(ok => {
    K.redraw = () => ok(live.draw(K, load));
  });

  assert.equal(live.draw(K, load), false);
  const view = window.document.getElementById("view");
  assert.equal(view?.textContent, "Opening the screen…");
  const line = view?.querySelector("p");
  assert.equal(line?.className, "opening-screen");
  assert.equal(line?.getAttribute("role"), "status");
  assert.equal(view?.getAttribute("aria-busy"), "true");

  read(screen);
  assert.equal(await drawn, true);
  assert.equal(view?.querySelector(".opening-screen"), null);
  assert.equal(window.document.body.dataset.cur, "o01-need");
  live.close();
});

test("a later move keeps the previous screen and does not flash Opening the screen", async () => {
  const live = liveScreen(),
    K = Object.create(null),
    need = { default: () => "The need" },
    home = { default: () => "Home" };
  let readNeed = (_: typeof need) => {};
  const needCode = new Promise<typeof need>(ok => {
      readNeed = ok;
    }),
    loadNeed = () => needCode;
  K.S = { view: "o01-need", state: "loaded" };
  const first = new Promise<boolean>(ok => {
    K.redraw = () => ok(live.draw(K, loadNeed));
  });
  assert.equal(live.draw(K, loadNeed), false);
  readNeed(need);
  assert.equal(await first, true);

  let readHome = (_: typeof home) => {};
  const homeCode = new Promise<typeof home>(ok => {
      readHome = ok;
    }),
    loadHome = () => homeCode;
  K.S.view = "o01-home";
  const second = new Promise<boolean>(ok => {
    K.redraw = () => ok(live.draw(K, loadHome));
  });
  assert.equal(live.draw(K, loadHome), false);
  const view = window.document.getElementById("view");
  assert.equal(view?.querySelector(".opening-screen"), null);
  assert.equal(window.document.body.dataset.cur, "o01-need");

  readHome(home);
  assert.equal(await second, true);
  assert.equal(window.document.body.dataset.cur, "o01-home");
  live.close();
});
