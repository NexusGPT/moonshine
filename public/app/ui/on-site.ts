/* Whether this build is the demo of a website (vite.config.ts, mode "demo"; demo.ts). It imports nothing, so any file can ask it as it
   loads. */
export const ON_SITE = import.meta.env?.MODE === "demo";
/** What a screen says when the AI gave nothing: in the demo of a website there is none to ask. */
export const noAnswer = (words: string) => (ON_SITE ? "The AI works in your own copy of Moonshine" : words);
