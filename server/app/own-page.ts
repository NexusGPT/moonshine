/* How the two answers a page starts from (GET /api/v3/boot and /api/v3/state) go out compressed, and stay safe.

   The length of a compressed answer can give away what is in it: a text that repeats another one costs almost nothing. Somebody who
   gets a guess into the answer and reads its length on the wire learns whether the guess was right (the BREACH attack). So:
   - The answer repeats nothing of its request: a route says so with `ownPage: true` (router.ts), and boot.test.ts holds the two
     routes to it. Every other answer of /api/ goes out as it is.
   - Only the app's own page gets it compressed: the browser itself says which site asks (Sec-Fetch-Site), and no page can write that
     header. Another site can still open the app, whose page then asks; the two points below do not count on this one.
   - Each document is compressed on its own, as is each other part of the answer: what a text in one of them repeats of another is
     not found, so a guess stored in one says nothing about the rest.
   - The length goes up to the next STEP: the few bytes a guess would save are lost in it, and loading the page again gives the same. */
import { promisify } from "node:util";
import zlib from "node:zlib";
import { encodingFor, MIN_BYTES } from "../static-answer.ts";

/** What the answer depends on besides its address. */
export const VARY = "Accept-Encoding, Sec-Fetch-Site";
/** Every compressed answer is a multiple of this many bytes long; under 64 kB, the most one stored block of gzip holds. */
export const STEP = 16_384;

const deflate = promisify(zlib.deflateRaw);
/* A part ends on a whole byte and is not the last (Z_SYNC_FLUSH), so the parts one after the other are one gzip body. */
const PART = { level: 4, finishFlush: zlib.constants.Z_SYNC_FLUSH };
const HEAD = Buffer.from([0x1f, 0x8b, 8, 0, 0, 0, 0, 0, 0, 0xff]);

/** The JSON of an object, a part for each of its names; joined, the parts are what JSON.stringify makes of it. */
const partsOf = (o: object, of = (_name: string, v: unknown) => [JSON.stringify(v)]) => [
  "{",
  ...Object.entries(o)
    .filter(([, v]) => v !== undefined)
    .flatMap(([k, v], i) => [`${i ? "," : ""}${JSON.stringify(k)}:`, ...of(k, v)]),
  "}"
];
/** The parts of an answer: each of its documents, whatever that is named or holds, and each thing beside them. */
const partsOfAnswer = (value: object) =>
  partsOf(value, (k, v) =>
    k === "docs" && v && typeof v === "object" && !Array.isArray(v) ? partsOf(v) : [JSON.stringify(v)]
  );

/** The answer in gzip for the app's own page, or null when it goes out as it is. */
export async function forOwnPage(headers: import("node:http").IncomingHttpHeaders, value: object) {
  if (headers["sec-fetch-site"] !== "same-origin" || !encodingFor(headers["accept-encoding"], ["gzip"])) return null;
  const parts = partsOfAnswer(value).map(p => Buffer.from(p));
  if (parts.reduce((sum, p) => sum + p.length, 0) < MIN_BYTES) return null;
  const packed = [HEAD, ...(await Promise.all(parts.map(p => deflate(p, PART))))],
    used = packed.reduce((sum, p) => sum + p.length, 0) + 5 + 8,
    /* blanks JSON allows at its end, kept as they are in the last block, so the length is exact */
    blanks = Buffer.alloc((STEP - (used % STEP)) % STEP, " "),
    last = Buffer.alloc(5),
    tail = Buffer.alloc(8);
  last.writeUInt8(1, 0);
  last.writeUInt16LE(blanks.length, 1);
  last.writeUInt16LE(0xffff - blanks.length, 3);
  parts.push(blanks);
  tail.writeUInt32LE(
    parts.reduce((sum, p) => zlib.crc32(p, sum), 0),
    0
  );
  tail.writeUInt32LE(parts.reduce((sum, p) => sum + p.length, 0) >>> 0, 4);
  return Buffer.concat([...packed, last, blanks, tail]);
}
