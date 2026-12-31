/* A dropped file gives its words. Invented files only. Run: node --test public/app/ui/newneed/file-text.test.ts */
import assert from "node:assert/strict";
import { test } from "node:test";
import { deflateRawSync } from "node:zlib";
import { cut, textOf } from "./file-text.ts";

/* a zip of one packed entry, as a Word file holds its document */
function docx(name: string, body: string) {
  const file = Buffer.from(name),
    packed = deflateRawSync(Buffer.from(body)),
    local = Buffer.alloc(30),
    entry = Buffer.alloc(46),
    end = Buffer.alloc(22);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(8, 8);
  local.writeUInt32LE(packed.length, 18);
  local.writeUInt16LE(file.length, 26);
  entry.writeUInt32LE(0x02014b50, 0);
  entry.writeUInt16LE(8, 10);
  entry.writeUInt32LE(packed.length, 20);
  entry.writeUInt16LE(file.length, 28);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(local.length + file.length + packed.length, 16);
  return Buffer.concat([local, file, packed, entry, file, end]);
}

test("a text file, and a Word file by its paragraphs", async () => {
  assert.equal(await textOf(new File(["Planner in Ghent"], "note.txt", { type: "text/plain" })), "Planner in Ghent");
  const xml =
    '<w:document><w:p><w:r><w:t>Planner &amp; buyer</w:t></w:r></w:p><w:p><w:pPr/><w:r><w:t xml:space="preserve">Ghent, </w:t></w:r><w:r><w:t>Dutch</w:t></w:r></w:p></w:document>';
  const word = new File([new Uint8Array(docx("word/document.xml", xml))], "role.docx");
  assert.equal(await textOf(word), "Planner & buyer\nGhent, Dutch");
});

test("another kind, or a broken file, gives no words", async () => {
  assert.equal(await textOf(new File(["x"], "picture.png", { type: "image/png" })), "");
  assert.equal(await textOf(new File(["not a zip"], "broken.docx")), "");
});

test("a long file is cut, and one short line says so", () => {
  assert.deepEqual(cut("short"), { text: "short", said: "" });
  const long = cut("x".repeat(25000));
  assert.equal(long.text.length, 20000);
  assert.match(long.said, /first 20,000 characters/);
});
