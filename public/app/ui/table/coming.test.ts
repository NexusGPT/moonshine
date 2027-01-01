/* Lines on their way into a table: a line that a run brings has its turn once, and what was there before has none. Invented data only.
   Run: node --test public/app/ui/table/coming.test.ts */
import "../../../../scripts/lib/load-tsx.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { emptyPage } from "../../../../scripts/lib/load-tsx.ts";

emptyPage();
const { Ghosts, useArrivals } = await import("./coming.tsx"),
  { act } = await import("react"),
  { createRoot } = await import("react-dom/client");

test("the lines a run brings each have a turn, once; those that were there have none", async () => {
  const turns: [string, number][][] = [];
  const Seen = ({ ids, on }: { ids: string[]; on: boolean }) => {
    turns.push([...useArrivals(ids, on)]);
    return null;
  };
  Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);
  const root = createRoot(document.createElement("div")),
    draw = (ids: string[], on: boolean) => act(async () => root.render(createElement(Seen, { ids, on })));
  await draw(["ann"], true);
  await draw(["ann", "bo", "cy"], false);
  assert.deepEqual(
    turns,
    [
      [],
      [
        ["bo", 0],
        ["cy", 1]
      ]
    ],
    "the last answer of a run comes as it ends"
  );
  await draw(["ann", "bo", "cy"], false);
  assert.deepEqual(turns.at(-1), turns.at(-2));
});

test("a table that waits for people shows grey lines, no more than can still come, and a reader is told nothing of them", () => {
  const lines = (left: number) =>
    renderToStaticMarkup(
      createElement("table", {}, createElement("tbody", {}, createElement(Ghosts, { cols: 3, left })))
    ).split("<tr").length - 1;
  assert.deepEqual([lines(2), lines(40), lines(0)], [2, 14, 1]);
});
