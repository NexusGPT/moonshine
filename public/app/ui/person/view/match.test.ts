/* What the people search said of a person for a need stands on their Match, with or without confirmed criteria, on the side
   panel and on the full page. Invented data only. Run: node --test public/app/ui/person/view/match.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { emptyPage } from "../../../../../scripts/lib/load-tsx.ts";

emptyPage();
await import("../../screen-need.ts");
const words = await import("../../words.ts"),
  { Match, PageMatch } = await import("./match.tsx");
words.start();

const part = <T>(v: T) => v,
  p = part({ id: "inv-1", name: "Invented Person" }),
  fit = {
    score: 82,
    reason: "Invented reason of the search",
    checks: [{ label: "Planning", verdict: "met", evidence: null }]
  },
  need = { added: [{ id: "inv-1", fit }] },
  v = { cur: { need, score: null }, criteria: [] };

const drawn = (View: typeof Match) =>
  renderToStaticMarkup(createElement(View, JSON.parse(JSON.stringify({ K: {}, p, v }))));

for (const [where, View] of [
  ["side panel", Match],
  ["full page", PageMatch]
] as const) {
  test(`the ${where} shows the search's score out of 100, its reason and its checks, where the search scores`, () => {
    words.APPSERVICE.searchScores = true;
    try {
      const html = drawn(View);
      assert.ok(html.includes('data-search-fit-score="">82<'));
      assert.ok(html.includes("out of 100"));
      assert.ok(html.includes("Invented reason of the search"));
      assert.ok(html.includes('data-search-fit-check="met"'));
    } finally {
      words.APPSERVICE.searchScores = false;
    }
  });
  test(`the ${where} keeps the search's reason and checks but not its number, where the criteria score: one score`, () => {
    const html = drawn(View);
    assert.ok(!html.includes("data-search-fit-score"));
    assert.ok(!html.includes("out of 100"));
    assert.ok(html.includes("Invented reason of the search"));
    assert.ok(html.includes('data-search-fit-check="met"'));
  });
}
