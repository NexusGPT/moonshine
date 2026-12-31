/* The proposals as one list, and the quiet line while the words are read. */
import type { AddedLine, Proposals, TextLine, WeightLine } from "../../reason.ts";
import { APPBRAND } from "../../words.ts";

export type Line = (WeightLine & { k: "weights" }) | (TextLine & { k: "texts" }) | (AddedLine & { k: "added" });

export const linesOf = (p: Proposals): Line[] => [
  ...p.weights.map(x => ({ ...x, k: "weights" as const })),
  ...p.texts.map(x => ({ ...x, k: "texts" as const })),
  ...p.added.map(x => ({ ...x, k: "added" as const }))
];

export const waits = (state: string) =>
  state === "asking"
    ? `${APPBRAND.name} is reading your words`
    : state === "failed"
      ? `${APPBRAND.name} has not read your words yet`
      : "";
