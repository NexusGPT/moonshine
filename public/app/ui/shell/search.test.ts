/* How the words found by the search box are cut out of a name. Run: node --test public/app/ui/shell/search.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { fold } from "../fold.ts";
import { cuts } from "../people/said.ts";

const found = (text: string, q: string) => cuts(text, [fold(q)]).map(([piece, hit]) => (hit ? `<${piece}>` : piece));

test("the words found are cut out of the name as it is written, a sign of HTML or of a pattern included", () => {
  assert.deepEqual(found("Contract & Claims Manager", "claims"), ["Contract & ", "<Claims>", " Manager"]);
  assert.deepEqual(found("Contract & Claims Manager", "&"), ["Contract ", "<&>", " Claims Manager"]);
  /* "amp" stands in the text only once it is turned into HTML */
  assert.deepEqual(found("Contract & Claims Manager", "amp"), ["Contract & Claims Manager"]);
  assert.deepEqual(found("C++ (senior)", "C++ ("), ["<C++ (>", "senior)"]);
  assert.deepEqual(found("Data data", "DATA"), ["<Data>", " ", "<data>"]);
  assert.deepEqual(found("Ayşe Çelik", "celik"), ["Ayşe ", "<Çelik>"]);
  assert.deepEqual(found("Łukasz Yıldız", "yildiz"), ["Łukasz ", "<Yıldız>"]);
  assert.deepEqual(found("Data", ""), ["Data"]);
});
