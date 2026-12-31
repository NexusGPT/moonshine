/* Z takes back what the last message offers to take back, while the message shows: one place for every "Undo Z". */
export type Pressed = { key: string; metaKey: boolean; ctrlKey: boolean; altKey: boolean };

/** the "Undo" of the message that shows, when this key is meant for it. No field may hold the focus: there Z is a letter. */
export function undoFor<T>(
  e: Pressed,
  focus: { tagName: string; isContentEditable?: boolean } | null,
  offer: () => T | null
) {
  if (e.key.toLowerCase() !== "z" || e.metaKey || e.ctrlKey || e.altKey) return null;
  if (focus && (/^(INPUT|TEXTAREA|SELECT)$/.test(focus.tagName) || focus.isContentEditable)) return null;
  return offer();
}
