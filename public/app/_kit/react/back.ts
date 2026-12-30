/* Back closes what a screen lays over the page (cover.ts, which knows nothing of React: the frame of the app reads it first). */
import { useLayoutEffect, useRef } from "react";
import { cover } from "../cover.ts";

/** Back calls `close` while `on` */
export function useBack(close: () => void, on = true) {
  const now = useRef(close);
  now.current = close;
  useLayoutEffect(() => (on ? cover(() => now.current()) : undefined), [on]);
}
