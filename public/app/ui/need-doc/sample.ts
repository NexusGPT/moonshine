/* What the need of the sample holds before anyone touches it: its job text, three notes and a short silent recording. */
import type { Need } from "../../../../src/screen-types.ts";
import type { Doc } from "./types.ts";

/* A small invented recording made in code: three seconds of silence (8 kHz, 8 bit, mono), so that the sample call note has something to
   open. */
const silentWav = () => {
  try {
    const n = 24000,
      b = new Uint8Array(44 + n),
      v = new DataView(b.buffer),
      w = (o: number, t: string) => {
        for (let i = 0; i < t.length; i++) b[o + i] = t.charCodeAt(i);
      };
    w(0, "RIFF");
    v.setUint32(4, 36 + n, true);
    w(8, "WAVEfmt ");
    v.setUint32(16, 16, true);
    v.setUint16(20, 1, true);
    v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true);
    v.setUint32(28, 8000, true);
    v.setUint16(32, 1, true);
    v.setUint16(34, 8, true);
    w(36, "data");
    v.setUint32(40, n, true);
    b.fill(128, 44);
    return URL.createObjectURL(new Blob([b], { type: "audio/wav" }));
  } catch {
    return "";
  }
};

const JOB = (c: string) =>
  `${c} needs a contract and claims manager for its grid projects in Belgium. The person runs the contracts of two substation work packages, prepares and defends the claims, and coaches two junior contract engineers.\n\nStart in January, four days a week on site in Antwerp. The client wants someone who has already defended a claim above one million euro.`;
/* the job text in paragraphs: the first stays in the Job block, the others are free paragraph blocks right under it (a small gap, not an empty line) */
const splitJob = (t: unknown) =>
  String(t || "")
    .split(/\n\s*\n/)
    .map(x => x.trim())
    .filter(Boolean);
/* brief-type: the shape of a job text, read from the text itself (no AI, no server call). Pure: texts in, blocks out; no word changes.
 shapeRun(texts) reads the job block and the paragraph blocks under it as one text (they were split at blank lines) and gives blocks of four kinds:
   { k: "title" | "intro" | "p", x, s, o }  and  { k: "list", items: [{ x, m, s, o }] }   (s: the source text, o: where the shown text starts in it)
 title: a line of 60 characters at most, not ending with a full stop or a colon, followed by a line ending with a colon, by a list, or (alone on its
 line) by a blank line then more text. list: two or more lines that start with a dash, a bullet sign or a number, or two or more one-sentence lines
 under a line ending with a colon (that line is the list's intro). The mark of a marked line is kept apart (m), never shown twice. Everything else: paragraphs. */
const SAMPLE_NEED = /contract\s*&\s*claims?\s*manager/i;
export function seedDoc(sample: boolean, need: Partial<Need> | undefined) {
  const d: Doc = {
    blocks: [
      { id: "job", t: "job", x: "" },
      { id: "crit", t: "crit" },
      { id: "notes", t: "notes" }
    ],
    notes: [],
    files: []
  };
  if (sample && need && SAMPLE_NEED.test(String(need.need || ""))) {
    const now = Date.now(),
      ago = (h: number) => new Date(now - h * 36e5).toISOString();
    {
      const ps = splitJob(JOB(need.client || "The client"));
      d.blocks[0].x = ps[0];
      ps.slice(1).forEach((x, k) => {
        d.blocks.splice(1 + k, 0, { id: `jp${k}`, t: "p", x });
      });
    }
    d.notes = [
      {
        id: "s3",
        who: "Aline Dorsaert",
        at: ago(5),
        text: "The client prefers someone who has defended a claim above one million euro. I raised the weight of Negotiation.",
        tag: ""
      },
      {
        id: "s2",
        who: "Camille R.",
        at: ago(21),
        text: "Two people of the CRM pool look close. I ask when they are free.",
        tag: ""
      },
      {
        id: "s1",
        who: "Aline Dorsaert",
        at: ago(72),
        title: "Call with the project director",
        tag: "Client",
        text: "Budget confirmed. Start on 12 January. Two people interview: the project director and the contract lead.",
        recorder: true,
        link: silentWav(),
        todos: [
          { x: "Raise the weight of Negotiation", c: true },
          { x: "Send two profiles before 9 December", c: false },
          { x: "Ask the client for the interview dates", c: false }
        ]
      }
    ];
  }
  return d;
}
