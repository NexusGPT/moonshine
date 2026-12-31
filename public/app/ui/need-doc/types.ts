/* What the document of a need and its file viewer are made of. */
/** an action point of a recording */
export type DocAction = { id: string; text: string; done: boolean };
/** a to-do of a note (and the older form of an action point) */
export type DocTodo = { x: string; c: boolean; id?: string; who?: string; due?: string };
/** one block of the document (t: its kind) */
export type DocBlock = {
  id: string;
  t: string;
  x?: string;
  c?: boolean;
  fid?: string;
  link?: string;
  source?: string;
  externalId?: string | null;
  title?: string;
  startedAt?: string;
  durationSec?: number;
  summary?: string;
  actions?: DocAction[];
  syncedAt?: string | number | null;
  todos?: DocTodo[];
  date?: string;
  len?: string;
};
export type DocNote = {
  id: string;
  who: string;
  at: string;
  text: string;
  tag: string;
  by?: string;
  uid?: string | null;
  title?: string;
  recorder?: boolean;
  link?: string;
  todos?: DocTodo[];
  /** when it was moved to the top of the Notes tab */
  top?: string;
};
export type DocFile = {
  id: string;
  name: string;
  kind: string;
  size: number;
  mime?: string;
  n?: number;
  at?: string;
  by?: string;
  ready?: boolean;
  read?: () => Promise<Uint8Array<ArrayBuffer>>;
};
/** the document of one need, as stored */
export type Doc = { blocks: DocBlock[]; notes: DocNote[]; files: DocFile[]; start?: string };
/** what an onChange call carries */
export type Detail = { [key: string]: unknown };
/** what the viewer keeps of a file between two openings */
export type ViewPlace = {
  zoom?: number | "fit";
  tx?: number;
  ty?: number;
  thumbs?: boolean;
  page?: number;
  rate?: number;
};
/** what the viewer shows: a file or a recording */
export type ViewItem = {
  file?: DocFile;
  name: string;
  kind: string;
  size: number | null;
  link?: string;
  pseudo?: boolean;
};
export type PdfLib = typeof import("../pdf-lib.ts");
export type PdfDoc = Awaited<ReturnType<PdfLib["openPdf"]>>;
export type PdfTextBox = { s: string; l: number; t: number; w: number; h: number };
export type PptxZip = { [key: string]: unknown };
export type PptxPres = { slides: { [key: string]: unknown }[]; width: number; height: number };
export type Disposable = { dispose(): void };
/** the PowerPoint reader of _vendor/pptx-renderer, the part used here */
export type PptxLib = {
  buildPresentation(zip: PptxZip, o: { lazySlides: boolean }): PptxPres;
  parseZipLazyMedia(buf: ArrayBufferLike, limits: PptxZip): Promise<PptxZip>;
  RECOMMENDED_ZIP_LIMITS: PptxZip;
  materializeSlideNodes?: (pres: PptxPres, slide: PptxPres["slides"][number]) => void;
  renderSlide(
    pres: PptxPres,
    slide: PptxPres["slides"][number],
    o: {
      externalMedia: string;
      pdfjs: boolean;
      mediaUrlCache: Map<string, string>;
      chartInstances: Set<Disposable>;
      onNavigate: (target: { slideIndex?: number } | null) => void;
    }
  ): { element: HTMLElement; dispose(): void };
};
export type DocxDoc = {
  loadDocumentImage?: (...a: string[]) => Promise<string | null>;
  loadNumberingImage?: (...a: string[]) => Promise<string | null>;
};
export type DocxOptions = {
  className: string;
  inWrapper: boolean;
  breakPages: boolean;
  ignoreLastRenderedPageBreak: boolean;
  renderHeaders: boolean;
  renderFooters: boolean;
  renderFootnotes: boolean;
  renderEndnotes: boolean;
  useBase64URL: boolean;
  experimental: boolean;
};
/** the Word reader of _vendor/docx-preview, the part used here */
export type DocxLib = {
  parseAsync(buf: ArrayBufferLike, o: DocxOptions): Promise<DocxDoc>;
  renderDocument(wd: DocxDoc, o: DocxOptions): Promise<Node[]>;
};
