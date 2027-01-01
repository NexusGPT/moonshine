/* The tag beside the title of every screen while a part of the app is a stand-in: invented clients and people, messages that are
   not sent, AI answers from test cases. A connector says it is one (sample: true); the boot answer carries it
   (app.connectors[kind].sample) only where the sample agency was chosen, so an installation that works on its own data never has the
   tag. It is one word; the parts that are stand-ins now are in its hint and its spoken name. */
import { inDemo } from "./demo.ts";
import { answerOf, SETUP_URL } from "./read-ahead.ts";
import { APPBOOT } from "./store.ts";

/** The words of the tag, or null when no connector is a stand-in. */
export function tagWords(
  connectors: Record<string, { name?: string; sample?: boolean }> | null | undefined
): { head: string; text: string } | null {
  const is = (kind: string) => connectors?.[kind]?.sample === true;
  const invented = is("crm")
    ? is("people-search")
      ? "clients, needs and people are invented"
      : "clients and needs are invented"
    : is("people-search")
      ? "people found by a search are invented"
      : "";
  const parts = [
    invented,
    is("messaging") ? "no message is sent" : "",
    is("ai-steps") ? "AI answers are examples" : ""
  ].filter(Boolean);
  if (!parts.length) return null;
  const last = parts.pop();
  const text = parts.length ? `${parts.join(", ")} and ${last}` : `${last}`;
  return { head: invented ? "Sample data" : "Test setup", text: `${text[0].toUpperCase()}${text.slice(1)}.` };
}

/** While the sample agency's records are there, which need they are about. The server says so to the administrator. */
function sampleNeed() {
  const a = answerOf(SETUP_URL),
    said: { sample?: boolean } | null = a.status === 200 ? JSON.parse(a.responseText) : null;
  return said?.sample ? " The Data engineer need and its people are a sample." : "";
}

/** The tag (the frame's top strip and the Head of a screen draw it), "" when nothing is a stand-in, and in the demo, which says it itself. The words hold no data. */
export function sampleTag() {
  const w = inDemo() ? null : tagWords(APPBOOT?.app?.connectors);
  if (!w) return "";
  const text = w.text + sampleNeed();
  return `<a class="sample-tag" data-go="o01-connections" href="?view=o01-connections" aria-label="${w.head}: ${text} Open Connections" data-tip="${text} Open Connections">${w.head}</a>`;
}
