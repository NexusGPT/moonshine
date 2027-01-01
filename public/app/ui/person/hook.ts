/* The keys of the page of a person, told by the page once its code is read: the screens that start with the app do not read it. */
import type { App } from "../../../../src/screen-types.ts";

export const PAGE: { key?: (K: App, k: string, e: KeyboardEvent) => true | undefined } = {};
