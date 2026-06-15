/**
 * rich-text-utils.ts — Rich Text v2 (W1, in-house, no editor package).
 *
 * v1 stored a raw `html` string rendered via `dangerouslySetInnerHTML` — i.e.
 * trusted, unsanitised passthrough. v2 replaces that with a STRUCTURED block
 * model (`RichTextBlock[]`) that a PURE emitter (`renderRichTextHtml`) turns into
 * a small, fixed allowlist of safe tags with HTML-escaped text and href-allowlist
 * links. Because the emitter only ever PRODUCES safe markup (it never parses
 * arbitrary author HTML), no HTML sanitiser/parser dependency is needed and
 * injection is impossible by construction — consistent with the platform's
 * "structured model → safe emitter, never raw passthrough" rule (cf. gradients,
 * icons). v1 `html` remains a rendered legacy fallback for existing data.
 *
 * Pure functions only (asserted in rich-text.assertions.ts). No React/DB/I-O.
 */

import { sanitizeHref } from "./wrapper-link";

// ---------------------------------------------------------------------------
// Model
// ---------------------------------------------------------------------------

/** An inline run of text with optional emphasis + a link. */
export type RichTextRun = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  /** Sanitised href (http(s)/relative/mailto/tel via the shared allowlist). */
  href?: string;
};

export const RICH_TEXT_TEXT_BLOCKS = ["paragraph", "h2", "h3", "quote"] as const;
export const RICH_TEXT_LIST_BLOCKS = ["ul", "ol"] as const;
export type RichTextTextBlockType = (typeof RICH_TEXT_TEXT_BLOCKS)[number];
export type RichTextListBlockType = (typeof RICH_TEXT_LIST_BLOCKS)[number];
export type RichTextBlockType = RichTextTextBlockType | RichTextListBlockType;

export type RichTextTextBlock = { type: RichTextTextBlockType; runs: RichTextRun[] };
export type RichTextListBlock = { type: RichTextListBlockType; items: RichTextRun[][] };
export type RichTextBlock = RichTextTextBlock | RichTextListBlock;

export const MAX_RICH_TEXT_BLOCKS = 60;
export const MAX_RICH_TEXT_RUNS = 40;
export const MAX_RICH_TEXT_LIST_ITEMS = 40;
const MAX_RUN_TEXT = 5000;

const TEXT_BLOCK_TAG: Record<RichTextTextBlockType, string> = {
  paragraph: "p",
  h2: "h2",
  h3: "h3",
  quote: "blockquote",
};

function isTextBlockType(v: unknown): v is RichTextTextBlockType {
  return RICH_TEXT_TEXT_BLOCKS.includes(v as RichTextTextBlockType);
}
function isListBlockType(v: unknown): v is RichTextListBlockType {
  return RICH_TEXT_LIST_BLOCKS.includes(v as RichTextListBlockType);
}

// ---------------------------------------------------------------------------
// Normalization (pure; never mutate input)
// ---------------------------------------------------------------------------

function coerceText(v: unknown): string {
  if (typeof v !== "string") return "";
  return v.length > MAX_RUN_TEXT ? v.slice(0, MAX_RUN_TEXT) : v;
}

function normalizeRun(value: unknown): RichTextRun {
  const r = typeof value === "object" && value !== null ? (value as Partial<RichTextRun>) : {};
  const run: RichTextRun = { text: coerceText(r.text) };
  if (r.bold === true) run.bold = true;
  if (r.italic === true) run.italic = true;
  const href = sanitizeHref(r.href);
  if (href) run.href = href;
  return run;
}

function normalizeRuns(value: unknown): RichTextRun[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, MAX_RICH_TEXT_RUNS).map(normalizeRun);
}

/** Normalise a stored blocks value into a safe, bounded `RichTextBlock[]`. */
export function normalizeRichTextBlocks(value: unknown): RichTextBlock[] {
  if (!Array.isArray(value)) return [];
  const out: RichTextBlock[] = [];
  for (const raw of value.slice(0, MAX_RICH_TEXT_BLOCKS)) {
    if (typeof raw !== "object" || raw === null) continue;
    const b = raw as { type?: unknown; runs?: unknown; items?: unknown };
    if (isTextBlockType(b.type)) {
      out.push({ type: b.type, runs: normalizeRuns(b.runs) });
    } else if (isListBlockType(b.type)) {
      const items = Array.isArray(b.items)
        ? b.items.slice(0, MAX_RICH_TEXT_LIST_ITEMS).map(normalizeRuns)
        : [];
      out.push({ type: b.type, items });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Safe emitter (the ONLY producer of rich-text markup)
// ---------------------------------------------------------------------------

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderRuns(runs: RichTextRun[]): string {
  let html = "";
  for (const run of runs) {
    if (!run.text) continue;
    let inner = escapeHtml(run.text);
    if (run.bold) inner = `<strong>${inner}</strong>`;
    if (run.italic) inner = `<em>${inner}</em>`;
    const href = run.href ? sanitizeHref(run.href) : undefined;
    if (href) {
      const ext = /^https?:\/\//.test(href);
      const rel = ext ? ' rel="noopener noreferrer"' : "";
      inner = `<a href="${escapeHtml(href)}"${rel}>${inner}</a>`;
    }
    html += inner;
  }
  return html;
}

/**
 * Emit safe HTML for a normalized block list. Only ever produces the fixed tag
 * allowlist (p/h2/h3/blockquote/ul/ol/li/strong/em/a) with escaped text + safe
 * hrefs — so the output is trusted by construction.
 */
export function renderRichTextHtml(blocks: RichTextBlock[]): string {
  let html = "";
  for (const block of blocks) {
    if (isListBlockType(block.type)) {
      const items = (block as RichTextListBlock).items
        .map((item) => `<li>${renderRuns(item)}</li>`)
        .join("");
      if (items) html += `<${block.type}>${items}</${block.type}>`;
    } else {
      const tag = TEXT_BLOCK_TAG[block.type as RichTextTextBlockType];
      const inner = renderRuns((block as RichTextTextBlock).runs);
      if (inner) html += `<${tag}>${inner}</${tag}>`;
    }
  }
  return html;
}

/** True when a widget has v2 structured content (non-empty after normalize). */
export function hasRichTextBlocks(value: unknown): boolean {
  return normalizeRichTextBlocks(value).length > 0;
}

/**
 * Deep-clone richText props for widget/pattern duplication. `normalizeRichTextBlocks`
 * already builds fresh block/run objects, so it doubles as the deep copy.
 */
export function deepCloneRichTextProps(props: { html?: string; blocks?: unknown }): { html?: string; blocks?: RichTextBlock[] } {
  const blocks = normalizeRichTextBlocks(props.blocks);
  return blocks.length
    ? { ...(props.html !== undefined ? { html: props.html } : {}), blocks }
    : { ...(props.html !== undefined ? { html: props.html } : {}) };
}

// ---------------------------------------------------------------------------
// Editor ops (pure; the inspector authors single-run-per-block content — the
// model still supports multiple runs per block for import/round-trip).
// ---------------------------------------------------------------------------

const ALL_BLOCK_TYPES: RichTextBlockType[] = [...RICH_TEXT_TEXT_BLOCKS, ...RICH_TEXT_LIST_BLOCKS];

export function isRichTextBlockType(v: string): v is RichTextBlockType {
  return (ALL_BLOCK_TYPES as string[]).includes(v);
}

function isListBlock(block: RichTextBlock): block is RichTextListBlock {
  return block.type === "ul" || block.type === "ol";
}

export function createDefaultRichTextBlocks(): RichTextBlock[] {
  return [{ type: "paragraph", runs: [{ text: "" }] }];
}

/** Plain text of a block's first run (text blocks) / first item (lists). */
export function blockFirstText(block: RichTextBlock): string {
  return isListBlock(block) ? (block.items[0]?.[0]?.text ?? "") : (block.runs[0]?.text ?? "");
}

function emptyForType(type: RichTextBlockType): RichTextBlock {
  return type === "ul" || type === "ol" ? { type, items: [[{ text: "" }]] } : { type, runs: [{ text: "" }] };
}

export function addRichTextBlock(blocks: RichTextBlock[], type: RichTextBlockType): RichTextBlock[] {
  const n = normalizeRichTextBlocks(blocks);
  if (n.length >= MAX_RICH_TEXT_BLOCKS) return n;
  return [...n, emptyForType(type)];
}

export function removeRichTextBlock(blocks: RichTextBlock[], index: number): RichTextBlock[] {
  return normalizeRichTextBlocks(blocks).filter((_, i) => i !== index);
}

export function moveRichTextBlock(blocks: RichTextBlock[], index: number, delta: number): RichTextBlock[] {
  const n = normalizeRichTextBlocks(blocks);
  const target = index + delta;
  if (index < 0 || index >= n.length || target < 0 || target >= n.length) return n;
  const next = [...n];
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  return next;
}

/** Change a block's type, carrying its first text across the text↔list boundary. */
export function setRichTextBlockType(blocks: RichTextBlock[], index: number, type: RichTextBlockType): RichTextBlock[] {
  const n = normalizeRichTextBlocks(blocks);
  return n.map((b, i) => {
    if (i !== index) return b;
    const text = blockFirstText(b);
    if (type === "ul" || type === "ol") return { type, items: [[{ text }]] };
    return { type, runs: [{ text }] };
  });
}

/** Set the (single-run) text of a text block. */
export function setRichTextBlockText(blocks: RichTextBlock[], index: number, text: string): RichTextBlock[] {
  const n = normalizeRichTextBlocks(blocks);
  return n.map((b, i) => {
    if (i !== index || isListBlock(b)) return b;
    return { type: b.type, runs: [{ ...b.runs[0], text: coerceText(text) }] };
  });
}

/** Toggle bold/italic on a text block's single run. */
export function toggleRichTextBlockMark(blocks: RichTextBlock[], index: number, mark: "bold" | "italic"): RichTextBlock[] {
  const n = normalizeRichTextBlocks(blocks);
  return n.map((b, i) => {
    if (i !== index || isListBlock(b)) return b;
    const run: RichTextRun = { ...(b.runs[0] ?? { text: "" }) };
    if (run[mark]) delete run[mark];
    else run[mark] = true;
    return { type: b.type, runs: [run] };
  });
}

/** Set/clear the link href on a text block's single run (sanitised). */
export function setRichTextBlockHref(blocks: RichTextBlock[], index: number, href: string): RichTextBlock[] {
  const n = normalizeRichTextBlocks(blocks);
  return n.map((b, i) => {
    if (i !== index || isListBlock(b)) return b;
    const run: RichTextRun = { ...(b.runs[0] ?? { text: "" }) };
    const safe = sanitizeHref(href);
    if (safe) run.href = safe;
    else delete run.href;
    return { type: b.type, runs: [run] };
  });
}

// --- list-block item ops ----------------------------------------------------

export function addRichTextListItem(blocks: RichTextBlock[], index: number): RichTextBlock[] {
  const n = normalizeRichTextBlocks(blocks);
  return n.map((b, i) => {
    if (i !== index || !isListBlock(b)) return b;
    if (b.items.length >= MAX_RICH_TEXT_LIST_ITEMS) return b;
    return { type: b.type, items: [...b.items, [{ text: "" }]] };
  });
}

export function setRichTextListItemText(blocks: RichTextBlock[], index: number, itemIndex: number, text: string): RichTextBlock[] {
  const n = normalizeRichTextBlocks(blocks);
  return n.map((b, i) => {
    if (i !== index || !isListBlock(b)) return b;
    return { type: b.type, items: b.items.map((it, j) => (j === itemIndex ? [{ ...it[0], text: coerceText(text) }] : it)) };
  });
}

export function removeRichTextListItem(blocks: RichTextBlock[], index: number, itemIndex: number): RichTextBlock[] {
  const n = normalizeRichTextBlocks(blocks);
  return n.map((b, i) => {
    if (i !== index || !isListBlock(b)) return b;
    return { type: b.type, items: b.items.filter((_, j) => j !== itemIndex) };
  });
}
