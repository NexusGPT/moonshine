/* A new client from a web address or a name. Invented data only. Run: node --test public/app/ui/clients/address.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyPage } from "../../../../scripts/lib/load-tsx.ts";
import { start as startWords } from "../words.ts";

emptyPage();
startWords();
const { match, read } = await import("./address.ts");

test("an address gives its host without www, port, path or capitals, and the name from it", () => {
  const cases: [string, string, string][] = [
    ["https://www.harbour-works.example/about", "harbour-works.example", "Harbour Works"],
    ["http://harbour-works.example", "harbour-works.example", "Harbour Works"],
    ["www.harbour-works.example", "harbour-works.example", "Harbour Works"],
    ["HTTPS://WWW.Harbour-Works.Example/", "harbour-works.example", "Harbour Works"],
    ["harbour-works.example:8080/a?b=1#c", "harbour-works.example", "Harbour Works"],
    ["https://harbour-works.example./team", "harbour-works.example", "Harbour Works"],
    ["  tidemark.example  ", "tidemark.example", "Tidemark"],
    ["https://user:pw@tidemark.example/x", "tidemark.example", "Tidemark"],
    ["www2.tide_mark.example", "www2.tide_mark.example", "Www2"],
    ["Harbour Works yard", "", "Harbour Works yard"]
  ];
  for (const [text, domain, name] of cases) assert.deepEqual(read(text), { name, domain }, text);
});

test("the same client is the same name or the same domain; a near name is a hint only", () => {
  const rows = [
    { name: "Palace Group", domain: "palace.example" },
    { name: "Tidemark", domain: "www.tidemark.example" }
  ];
  assert.equal(match(rows, "Ace").same, undefined);
  assert.equal(match(rows, "Ace").near?.name, "Palace Group");
  assert.equal(match(rows, "palace group").same?.name, "Palace Group");
  assert.equal(match(rows, "https://tidemark.example/x").same?.name, "Tidemark");
  assert.equal(match(rows, "palace.example").same?.name, "Palace Group");
});
