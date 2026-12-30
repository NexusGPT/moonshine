/* How the two answers a page starts from (GET /api/v3/boot and /api/v3/state) go out compressed, and stay safe.

   The length of a compressed answer can give away what is in it, when somebody else can have the reader's browser ask for it with
   their own guess in the request, and read the length on the wire (the BREACH attack). Each of these keeps that out:
   - Only the app's own page gets it compressed: the browser itself says which site asks (Sec-Fetch-Site), and no page can write that
     header. Any other site, and a caller that does not say, gets the answer as it is.
   - The answer repeats nothing of the request, so a guess cannot stand in it. A route says so with `ownPage: true` (router.ts), and
     boot.test.ts holds the two routes to it. Every other answer of /api/ goes out as it is.
   - Each answer ends in a random number of blanks, which JSON allows, so the same data never has one length. */
import { randomBytes, randomInt } from "node:crypto";
import { promisify } from "node:util";
import zlib from "node:zlib";
import { encodingFor, MIN_BYTES } from "../static-answer.ts";

/* Quality 4: made anew for each start, so quick before small. */
const BROTLI = { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 } };
const brotli = promisify(zlib.brotliCompress);
const gzip = promisify(zlib.gzip);

/** What the answer depends on besides its address. */
export const VARY = "Accept-Encoding, Sec-Fetch-Site";

const MOST_BLANKS = 400;
const blanks = () => Array.from(randomBytes(randomInt(MOST_BLANKS)), b => " \t\n\r"[b & 3]).join("");

/** The JSON text compressed for the app's own page, or null when it goes out as it is. */
export async function forOwnPage(headers: import("node:http").IncomingHttpHeaders, json: string) {
  if (headers["sec-fetch-site"] !== "same-origin" || json.length < MIN_BYTES) return null;
  const encoding = encodingFor(headers["accept-encoding"]);
  if (!encoding) return null;
  const body = Buffer.from(json + blanks());
  return { encoding, body: encoding === "br" ? await brotli(body, BROTLI) : await gzip(body) };
}
