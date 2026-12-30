/* A page leaves timers behind: a message that hides after three seconds, a hint that waits for the pointer. They must not keep a test
   file open once its tests are done, while others wait for its place. */
import { after } from "node:test";

/** From here on, no timer a page starts outlives the file's last test. */
export function timersEndWithTests() {
  const { setTimeout: start } = globalThis,
    started: NodeJS.Timeout[] = [];
  let over = false;
  Object.defineProperty(globalThis, "setTimeout", {
    ...Object.getOwnPropertyDescriptor(globalThis, "setTimeout"),
    value: Object.assign((...given: Parameters<typeof start>) => {
      const timer = start(...given);
      if (over) timer.unref();
      else started.push(timer);
      return timer;
    }, start)
  });
  after(() => {
    over = true;
    for (const timer of started) timer.unref();
  });
}
