/* The words of Connections: what each state of a service means, and the mark of the one to start with. */
import { BL, GY, IN, OR, PL, an, box, clock, cross, g, tick } from "../../_kit/react/say/draw.ts";
import type { Words } from "./index.ts";

/* the app and a service, and what stands between them */
const pair = (mark: string, line: string) =>
  g(64, 56, box("M", IN, 40), an("pop9")) +
  `<line x1="88" y1="56" x2="180" y2="56" stroke="${line}" stroke-width="3" stroke-linecap="round" pathLength="1" class="q9 dash9" style="--d:200ms"/>` +
  g(204, 56, box("S", BL, 40), an("pop9", 120)) +
  g(134, 56, mark, an("pop9", 520));

export const words: Words = {
  "connected": { title: "Connected", pic: pair(tick(), BL), text: "Its last test passed. It is in use now." },
  "off": {
    title: "Not connected",
    pic: pair(cross, GY),
    text: "Nothing is read and nothing is sent. Press Connect to set it up."
  },
  "waiting": {
    title: "Waiting for its key",
    pic: pair(clock(OR), GY),
    text: "It is chosen, but its key is not there yet. Press Connect and paste it."
  },
  "failed": {
    title: "Last test failed",
    pic: pair(cross, OR),
    text: "The service refused the last test, or did not answer. The card says its own words. Press Reconnect."
  },
  "preferred": {
    title: "Preferred",
    pic: g(134, 56, box("1", BL, 44), an("pop9")) + g(186, 56, box("2", PL, 34), an("pop9", 200)),
    text: "The one to start with: it needs the least to set up and run."
  }
};
