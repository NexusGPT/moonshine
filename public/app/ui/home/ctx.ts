/* What every tile of Home reads and can change. */
import type { App, Needs } from "../../../../src/screen-types.ts";
import type { Part } from "./chart.tsx";
import type { Facts } from "./facts.ts";
import type { Tile } from "./grid.ts";
import type { Page } from "./query.ts";

export type Ctx = {
  K: App;
  X: Needs;
  F: Facts;
  page: Page;
  /** the stage whose people the waiting list shows; -1 none */
  stage: number;
  setStage(k: number): void;
  setClient(c: string): void;
  setNeed(n: string): void;
  tab: "replies" | "tasks";
  setTab(t: "replies" | "tasks"): void;
  change(tile: Tile): void;
  /** a press on a part of a chart, from outside Edit */
  press(tile: Tile, part: Part): void;
  redraw(): void;
};
