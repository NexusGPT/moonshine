/* The words of a file dropped or chosen on New need: a text file as it is, a PDF by the app's PDF reader, a Word file from the XML in it.
   "" for any other kind, or for a file that holds no words; the first 20,000 signs. */
const MOST = 20000;
/** the text of a file as the form keeps it, and the line that says it was cut */
export const cut = (text: string) => ({
  text: text.slice(0, MOST),
  said: text.length > MOST ? "The file is long: its first 20,000 characters are kept." : ""
});

const u16 = (b: DataView, at: number) => b.getUint16(at, true);
const u32 = (b: DataView, at: number) => b.getUint32(at, true);

/** one entry of a zip, unpacked: a Word file is a zip */
export async function entryOf(bytes: Uint8Array<ArrayBuffer>, name: string): Promise<string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  /* the list of entries is found from the end */
  let end = bytes.length - 22;
  while (end >= 0 && u32(view, end) !== 0x06054b50) end--;
  if (end < 0) return "";
  let at = u32(view, end + 16);
  for (let i = u16(view, end + 10); i > 0; i--) {
    const method = u16(view, at + 10),
      size = u32(view, at + 20),
      long = u16(view, at + 28),
      local = u32(view, at + 42),
      is = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + long));
    if (is === name) {
      const from = local + 30 + u16(view, local + 26) + u16(view, local + 28),
        packed = bytes.slice(from, from + size);
      if (method === 0) return new TextDecoder().decode(packed);
      return new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
    }
    at += 46 + long + u16(view, at + 30) + u16(view, at + 32);
  }
  return "";
}

const ENTITIES: { [name: string]: string } = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
/** the words of a Word document's XML, a line for each paragraph */
export const wordsOfXml = (xml: string) =>
  [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>/g)]
    .map(([p]) =>
      [...p.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>|<w:(?:tab|br)\/>/g)]
        .map(m => m[1] ?? " ")
        .join("")
        .replace(/&(amp|lt|gt|quot|apos);/g, (_, n) => ENTITIES[n])
    )
    .filter(line => line.trim())
    .join("\n");

async function pdfText(bytes: Uint8Array) {
  const { openPdf } = await import("../pdf-lib.ts"),
    doc = await openPdf(bytes),
    pages: string[] = [];
  for (let n = 1; n <= doc.numPages && pages.join("\n").length < MOST; n++) {
    const content = await (await doc.getPage(n)).getTextContent();
    pages.push(content.items.map(i => ("str" in i ? i.str + (i.hasEOL ? "\n" : "") : "")).join(""));
  }
  return pages.join("\n");
}

export async function textOf(f: File): Promise<string> {
  try {
    const name = f.name.toLowerCase();
    let text = "";
    if (name.endsWith(".pdf")) text = await pdfText(new Uint8Array(await f.arrayBuffer()));
    else if (name.endsWith(".docx"))
      text = wordsOfXml(await entryOf(new Uint8Array(await f.arrayBuffer()), "word/document.xml"));
    else if (/^text\//.test(f.type) || /\.(txt|md|text)$/.test(name)) text = await f.text();
    return text;
  } catch {
    return "";
  }
}
