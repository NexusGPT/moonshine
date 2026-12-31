/* The .xlsx is read back: a zip whose files are the parts of one sheet, numbers and days as numbers. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { letters, serial, xlsx } from "./xlsx.ts";

/** the files of a zip that stores them as they are */
function unzip(z: Uint8Array) {
  const view = new DataView(z.buffer, z.byteOffset),
    text = new TextDecoder(),
    files: { [name: string]: string } = {};
  let at = 0;
  while (view.getUint32(at, true) === 0x04034b50) {
    const size = view.getUint32(at + 18, true),
      name = view.getUint16(at + 26, true),
      from = at + 30 + name;
    files[text.decode(z.subarray(at + 30, from))] = text.decode(z.subarray(from, from + size));
    at = from + size;
  }
  return files;
}

test("the letters of a column", () => {
  assert.deepEqual([0, 25, 26, 27, 52].map(letters), ["A", "Z", "AA", "AB", "BA"]);
});

test("numbers stay numbers, days stay days, the head stays in place", () => {
  const day = new Date(2027, 0, 12),
    files = unzip(
      xlsx("People", ["Name", "Fit", "Added"], [[{ v: "Ada & <Co>" }, { v: 83, style: "number" }, { v: day }]])
    );
  assert.deepEqual(Object.keys(files).sort(), [
    "[Content_Types].xml",
    "_rels/.rels",
    "xl/_rels/workbook.xml.rels",
    "xl/styles.xml",
    "xl/workbook.xml",
    "xl/worksheets/sheet1.xml"
  ]);
  const sheet = files["xl/worksheets/sheet1.xml"] ?? "";
  assert.match(sheet, /<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"\/>/);
  assert.match(sheet, /<c r="A2" s="0" t="inlineStr"><is><t xml:space="preserve">Ada &amp; &lt;Co&gt;<\/t>/);
  assert.match(sheet, /<c r="B2" s="6"><v>83<\/v><\/c>/);
  assert.ok(sheet.includes(`<c r="C2" s="2"><v>${serial(day)}</v></c>`));
  assert.equal(serial(day), 46399);
  assert.match(sheet, /<col min="1" max="1" width="12" customWidth="1"\/>/);
  assert.match(files["xl/styles.xml"] ?? "", /<b\/>/);
});
