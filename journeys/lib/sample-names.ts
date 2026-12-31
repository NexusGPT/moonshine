import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/** The names of the sample agency, its people and its clients: those of the list of invented names that its files hold. */
export function sampleNames(root: string) {
  const dir = path.join(root, "sample");
  const list: { names: string[]; people: string[] } = JSON.parse(
    readFileSync(path.join(dir, "invented-names.json"), "utf8")
  );
  const held = readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter(f => f.endsWith(".json") && f !== "invented-names.json")
    .map(f => readFileSync(path.join(dir, f), "utf8"))
    .join("\n");
  return [...list.names, ...list.people].filter(name => held.includes(name));
}
