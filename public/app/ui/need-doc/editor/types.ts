/* What the parts of the block editor share: the document, its lines on the page, and what each part gives the others. */
import type { Need } from "../../../../../src/screen-types.ts";
import type { Doc, DocBlock, DocFile } from "../types.ts";

export type Ctx = {
  need: Partial<Need>;
  readOnly: boolean;
  /** the words changed: the need is told at once, so that a page that leaves keeps them */
  typed(): void;
  /** "/Note" was chosen */
  note(): void;
};
export type SlashItem = { k: string; l: string; h: string; g: string; kw: string };
/** the open "/" menu */
export type Menu = {
  el: HTMLElement;
  t: HTMLElement;
  b: DocBlock;
  pos: number;
  q: string;
  sel: number;
  items: SlashItem[];
  update(t2: HTMLElement, b2: DocBlock, p2: number, q2: string): void;
  moveHl?: (instant?: boolean) => void;
  place?: () => void;
  off?: () => void;
};
export type EvMap = GlobalEventHandlersEventMap & WindowEventHandlersEventMap & DocumentEventMap;
type Pos = "start" | "end" | number | null;

/** what the frame gives every part */
export type Frame = {
  ctx: Ctx;
  ro: boolean;
  id: string | number;
  d: Doc;
  root: HTMLElement;
  wrap: HTMLElement;
  card: HTMLElement;
  list: HTMLElement;
  notices: HTMLElement;
  rows: Map<string, HTMLElement>;
  cleanup: (() => void)[];
  on<K extends keyof EvMap>(
    t: EventTarget,
    ev: K,
    fn: (e: EvMap[K]) => void,
    o?: boolean | AddEventListenerOptions
  ): void;
  touch(): void;
};
/** the lines of the document: built, placed, moved in and taken out */
export type Lines = {
  byId(i: string | undefined): DocBlock | undefined;
  fileOf(fid: string | undefined): DocFile | undefined;
  bRows(): HTMLElement[];
  plainOf(el: Element): string;
  build(b: DocBlock): HTMLElement;
  setMarker(row: Element, b: DocBlock): void;
  renumber(): void;
  sync(animate?: boolean): void;
  removeRow(bid: string): void;
  idx(bid: string): number;
  reveal(el: HTMLElement | null): void;
  focusBlock(bid: string, pos?: Pos): void;
  textRows(): DocBlock[];
  insertAt(i: number, b: DocBlock, o?: { focus?: boolean; pos?: Pos }): DocBlock;
  after(bid: string, b: DocBlock, o?: { focus?: boolean; pos?: Pos }): DocBlock;
  turn(b: DocBlock, t: string): void;
  del(bid: string): number | undefined;
  ensureTextAfter(bid: string): DocBlock;
};
/** what later parts add; each is set before any line is drawn */
export type Later = {
  slashCheck(t: HTMLElement, b: DocBlock): void;
  menuKey(e: KeyboardEvent, t: HTMLElement, b: DocBlock): boolean;
  closeMenu(): void;
  closeBm(): void;
  /** the open block menu, if any */
  bm(): { el: HTMLElement; t0: number } | null;
  addFiles(files: File[], afterId?: string | null, replaceId?: string | null): void;
  pickFile(afterId: string | null, replaceId: string | null): void;
  fillFile(r: HTMLElement, b: DocBlock): void;
  fillRec(r: HTMLElement, b: DocBlock): void;
};
export type Ed = Frame & Lines & Later;

export const TEXTT: { [t: string]: number } = { p: 1, h1: 1, h2: 1, h3: 1, ul: 1, ol: 1, quote: 1, todo: 1 };
/** the parts that are not moved away or taken out here: the job text, and the two that other tabs show */
export const FIXED: { [t: string]: number } = { job: 1, crit: 1, notes: 1 };
