/* The rules of the sheet that need no screen: what of a scale is sent, which mark a criterion has, how weights share 100. */
import type { Kind9, Level9 } from "./assess-types.ts";
import { spread } from "./weights.ts";

/** the written levels of a scored criterion; a must holds none, and a level with no words says nothing */
export const sentLevels = (must: boolean, levels: Level9[]) => (must ? [] : levels.filter(l => l.t.trim()));

/* the subject is read from the words of the name, so a criterion keeps its mark when it moves between groups */
const SUBJECTS: [RegExp, string, string][] = [
  [/\b(schedul|pipeline|automat|load)/i, "workflow", "#7656c9"],
  [/\b(engineer|technical|build|construct)/i, "hard-hat", "#c0662b"],
  [/\b(data|sql|warehouse|database|python)/i, "database", "#2f5cf2"],
  [/\b(french|dutch|english|german|languages|bilingual)/i, "languages", "#2f7d6d"],
  [/\b(year|experience|senior)/i, "calendar-days", "#4b5fc0"],
  [/\b(claim|contract|legal|law|fidic)/i, "scale", "#2f5cf2"],
  [/\b(sector|industry|utilit|energy|retail)/i, "factory", "#178f86"],
  [/\b(site|place|location|office|week|travel)/i, "map-pin", "#8a6a2f"],
  [/\b(lead|team|manag|mentor|stakeholder)/i, "users", "#b0527f"],
  [/\b(degree|master|bachelor|certif|diploma)/i, "graduation-cap", "#5a7a2f"]
];
const OTHERS = ["#2f5cf2", "#178f86", "#7656c9", "#b0527f", "#8a6a2f"];
/* the ready-made points (window.ts): each is known by its own mark and colour, whatever group it is put in */
const READY_MARKS: { [name: string]: { icon: string; hue: string } } = {
  "Stakeholder management": { icon: "network", hue: "#2f5cf2" },
  Analytical: { icon: "chart-column", hue: "#7656c9" },
  Rigour: { icon: "ruler", hue: "#178f86" },
  Autonomy: { icon: "compass", hue: "#c0662b" },
  Leadership: { icon: "flag", hue: "#b0527f" },
  "Written communication": { icon: "pen-line", hue: "#5a7a2f" }
};
export function markOf(name: string, kind: Kind9): { icon: string; hue: string } {
  const ready = READY_MARKS[name];
  if (ready) return ready;
  const found = SUBJECTS.find(([words]) => words.test(name)),
    icon = found?.[1] ?? (kind === "ask" ? "phone" : "circle-check");
  if (kind === "must" || kind === "ask") return { icon, hue: "#3f4656" };
  const sum = [...name].reduce((n, c) => n + c.charCodeAt(0), 0);
  return { icon, hue: found?.[2] ?? OTHERS[sum % OTHERS.length] };
}

/** the weights after one of them moved: the others share the rest of 100 in their proportions */
export function weighed(list: { id: string; weight: number }[], id: string, to: number) {
  const w: { [id: string]: number } = Object.fromEntries(list.map(c => [c.id, c.weight])),
    rest = list.filter(c => c.id !== id);
  w[id] = rest.length ? Math.max(0, Math.min(100, Math.round(to))) : 100;
  spread(w, rest, 100 - w[id]);
  return w;
}

/** a score of 0 to 100 from the weights of a draft and the points each criterion gives at that weight */
export function preview(w: { [id: string]: number }, points: (id: string, weight: number) => number) {
  const all = Object.values(w).reduce((a, b) => a + b, 0);
  return all ? Math.round((Object.entries(w).reduce((a, [id, v]) => a + points(id, v), 0) * 100) / all) : 0;
}
