/**
 * document-model.ts — Multi-canvas document model v2 (Phase M1).
 *
 * Implements vision §2.3. A **document** is one or more ordered **canvases**;
 * each canvas holds a `GridSection[]` (the existing v1 layout body) plus optional
 * per-canvas settings. Pages default to a SINGLE canvas (identical to today);
 * multi-canvas documents are the slide/snap-flow experience (M2).
 *
 * This module is PURE (no React, no DB, no I/O) and **additive**: it does not
 * change the stored format or the live single-canvas renderer/editor. It is the
 * foundation the pages-strip UI + multi-canvas public render (M1b/M2) build on.
 *
 * Back-compat is the invariant: `normalizeGridDocument` accepts a v1
 * `{ version: 1, sections }` (or a bare `{ sections }` / a raw section array) and
 * wraps it LOSSLESSLY into a single canvas. `documentToSections` flattens back,
 * so a v1 document round-trips to the same sections.
 */

import type { GridSection } from "./schema";
import { normalizeGridPageLayout } from "./validate";
import { deepCloneWidgetProps } from "./widget-deep-clone";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type CanvasHeightMode = "auto" | "fixed";

export type CanvasSettings = {
  /** Optional label shown in the pages strip. */
  name?: string;
  /** "auto" = content height (default); "fixed" = a set min-height. */
  heightMode?: CanvasHeightMode;
  /** Fixed min-height in px when `heightMode === "fixed"`. */
  fixedPx?: number;
  /** Optional full-bleed canvas background colour (hex). */
  background?: string;
  /** Optional full-bleed canvas background image (relative or http(s) URL). */
  backgroundImage?: string;
  /** Optional CSS entrance animation for the canvas segment (M2). */
  entrance?: CanvasEntrance;
  /**
   * When the canvas entrance plays (M2 viewport follow-up). Absent ⇒ "load"
   * (pure CSS, plays on render, zero JS). "viewport" ⇒ the canvas renders visible
   * at rest and `runtime/animations.js` adds the keyframe class when it scrolls
   * into view — meaningful for lower canvases in a tall multi-canvas document.
   * Only persisted alongside a chosen `entrance`.
   */
  entranceTrigger?: CanvasEntranceTrigger;
};

/** Per-canvas entrance animation (pure CSS, plays on render; zero JS). */
export type CanvasEntrance = "fade" | "slideUp" | "slideDown" | "zoom";
export const CANVAS_ENTRANCES: readonly CanvasEntrance[] = ["fade", "slideUp", "slideDown", "zoom"];

/** When a canvas entrance plays. Absent ⇒ "load" (the zero-JS default). */
export type CanvasEntranceTrigger = "load" | "viewport";
export const CANVAS_ENTRANCE_TRIGGERS: readonly CanvasEntranceTrigger[] = ["load", "viewport"];

export type GridCanvas = {
  id: string;
  sections: GridSection[];
  settings?: CanvasSettings;
};

/**
 * M2 — page flow mode for a multi-canvas document.
 *   - "vertical"      : canvases stack as full-height segments, CSS scroll-snap,
 *                       ZERO JS (default; also the JS-off fallback for the others).
 *   - "horizontal"    : canvases laid in a row; vertical scroll translates them
 *                       sideways via `runtime/scroll-modes.js`.
 *   - "splitParallel" : two columns with independent scroll rates (runtime).
 */
export type FlowMode = "vertical" | "horizontal" | "splitParallel";

export type DocumentFlow = {
  mode: FlowMode;
  /**
   * M2 — splitParallel left-column width as a percentage (the right column takes
   * the rest). Only meaningful for `splitParallel`. Clamped to [SPLIT_RATIO_MIN,
   * SPLIT_RATIO_MAX]; absent ⇒ 50 (even split).
   */
  splitRatio?: number;
};

export const FLOW_MODES: readonly FlowMode[] = ["vertical", "horizontal", "splitParallel"];

export const SPLIT_RATIO_MIN = 30;
export const SPLIT_RATIO_MAX = 70;
export const SPLIT_RATIO_DEFAULT = 50;
/** Discrete split ratios offered in the editor (left-column %). */
export const SPLIT_RATIOS: readonly number[] = [30, 40, 50, 60, 70];

/**
 * M2 — document background transition between canvases. Absent ⇒ "none" (each
 * canvas keeps its own background; current behaviour). "crossfade" ⇒ a fixed
 * background stage smoothly crossfades to the dominant canvas's background as you
 * scroll (a JS enhancement via `runtime/bg-crossfade.js`). JS-off / reduced-motion
 * fall back to the per-canvas backgrounds — so it is purely additive.
 */
export type DocumentBackgroundTransition = "crossfade";
export const DOCUMENT_BACKGROUND_TRANSITIONS: readonly DocumentBackgroundTransition[] = ["crossfade"];

export type GridDocument = {
  version: 2;
  canvases: GridCanvas[];
  /** Page flow mode (M2). Absent ⇒ vertical (the zero-JS default). */
  flow?: DocumentFlow;
  /** Background transition between canvases (M2). Absent ⇒ none (per-canvas bgs). */
  backgroundTransition?: DocumentBackgroundTransition;
  /**
   * C1b (#18) — grid density marker. `24` = double density (24/16/8 cols);
   * absent ⇒ base 12/8/4. Opt-in per document; `rescaleDocumentDensity` maps
   * placements between resolutions. See `grid-density.ts`.
   */
  gridDensity?: 24;
};

export const MAX_CANVASES = 24;
const MIN_FIXED_PX = 200;
const MAX_FIXED_PX = 8000;
const DEFAULT_FIXED_PX = 800;
const MAX_CANVAS_NAME = 80;

// ---------------------------------------------------------------------------
// ID generation
// ---------------------------------------------------------------------------

let idCounter = 0;
function genId(prefix: string): string {
  idCounter = (idCounter + 1) % 1_000_000;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}${idCounter.toString(36)}${rand}`;
}

export function genCanvasId(): string {
  return genId("cv");
}

// ---------------------------------------------------------------------------
// Settings normalization
// ---------------------------------------------------------------------------

/** Accept a 3- or 6-digit hex colour (with #); anything else → "". */
export function sanitizeCanvasColor(value: unknown): string {
  if (typeof value !== "string") return "";
  const s = value.trim();
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(s) ? s : "";
}

/** Accept a relative or http(s) image URL (no `//`, backslash, control bytes); else "". */
export function sanitizeCanvasImageUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  const s = value.trim();
  if (!s || s.length > 2048) return "";
  // eslint-disable-next-line no-control-regex
  if (/[\x00-\x1f\x7f]/.test(s) || s.includes("\\") || s.startsWith("//")) return "";
  return s.startsWith("/") || s.startsWith("https://") || s.startsWith("http://") ? s : "";
}

function normalizeCanvasSettings(value: unknown): CanvasSettings | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const raw = value as Partial<CanvasSettings>;
  const out: CanvasSettings = {};

  if (typeof raw.name === "string" && raw.name.trim()) {
    out.name = raw.name.trim().slice(0, MAX_CANVAS_NAME);
  }
  if (raw.heightMode === "fixed" || raw.heightMode === "auto") {
    out.heightMode = raw.heightMode;
  }
  if (out.heightMode === "fixed") {
    const px =
      typeof raw.fixedPx === "number" && Number.isFinite(raw.fixedPx)
        ? Math.round(raw.fixedPx)
        : DEFAULT_FIXED_PX;
    out.fixedPx = Math.min(MAX_FIXED_PX, Math.max(MIN_FIXED_PX, px));
  }
  const bg = sanitizeCanvasColor(raw.background);
  if (bg) out.background = bg;
  const bgImg = sanitizeCanvasImageUrl(raw.backgroundImage);
  if (bgImg) out.backgroundImage = bgImg;
  if (CANVAS_ENTRANCES.includes(raw.entrance as CanvasEntrance)) out.entrance = raw.entrance;
  // The trigger is only meaningful with an entrance; persist "viewport" only
  // (load is the default).
  if (out.entrance && raw.entranceTrigger === "viewport") out.entranceTrigger = "viewport";

  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * CSS class for a canvas's entrance animation, or `undefined`. A **viewport**-
 * triggered entrance gets NO class at render (the canvas is visible at rest);
 * `runtime/animations.js` adds it on intersection. A **load** entrance (default)
 * gets the keyframe class so it plays on render (pure CSS, zero JS).
 */
export function getCanvasEntranceClassName(canvas: GridCanvas): string | undefined {
  const e = canvas.settings?.entrance;
  if (!e) return undefined;
  if (canvas.settings?.entranceTrigger === "viewport") return undefined;
  return `vc-canvas-enter vc-canvas-enter-${e}`;
}

/**
 * `data-canvas-anim="<entrance>"` for a viewport-triggered canvas entrance, else
 * `undefined`. `runtime/animations.js` reads it and adds the `vc-canvas-enter`
 * classes when the canvas scrolls into view; with JS off the canvas just stays
 * visible at rest (no class, no shift).
 */
export function getCanvasEntranceDataAttributes(
  canvas: GridCanvas,
): Record<string, string> | undefined {
  const e = canvas.settings?.entrance;
  if (!e || canvas.settings?.entranceTrigger !== "viewport") return undefined;
  return { "data-canvas-anim": e };
}

/** True when a canvas plays its entrance on viewport intersection (needs the runtime). */
export function canvasEntranceNeedsRuntime(canvas: GridCanvas): boolean {
  return Boolean(canvas.settings?.entrance && canvas.settings?.entranceTrigger === "viewport");
}

/** True when any canvas in the document uses a viewport-triggered entrance. */
export function documentHasViewportCanvasEntrance(doc: GridDocument): boolean {
  return doc.canvases.some(canvasEntranceNeedsRuntime);
}

// ---------------------------------------------------------------------------
// Flow normalization / queries (M2)
// ---------------------------------------------------------------------------

export function normalizeFlowMode(value: unknown): FlowMode {
  return value === "horizontal" || value === "splitParallel" ? value : "vertical";
}

/** Clamp a split ratio (left-column %) to its bounds; non-numbers ⇒ default. */
export function normalizeSplitRatio(value: unknown): number {
  const n = typeof value === "number" && Number.isFinite(value) ? Math.round(value) : SPLIT_RATIO_DEFAULT;
  return Math.max(SPLIT_RATIO_MIN, Math.min(SPLIT_RATIO_MAX, n));
}

/** Normalised flow, or undefined for the default (vertical) so v1 wraps stay clean. */
function normalizeFlow(value: unknown): DocumentFlow | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const mode = normalizeFlowMode((value as Partial<DocumentFlow>).mode);
  if (mode === "vertical") return undefined;
  const flow: DocumentFlow = { mode };
  // Split ratio only applies to splitParallel; persist only a non-default value.
  if (mode === "splitParallel") {
    const ratio = normalizeSplitRatio((value as Partial<DocumentFlow>).splitRatio);
    if (ratio !== SPLIT_RATIO_DEFAULT) flow.splitRatio = ratio;
  }
  return flow;
}

/** The splitParallel left-column ratio (%), default 50. Only meaningful for splitParallel. */
export function getSplitRatio(doc: GridDocument): number {
  return normalizeSplitRatio(doc.flow?.splitRatio);
}

/**
 * The CSS `grid-template-columns` value for a non-default splitParallel ratio
 * (e.g. "60fr 40fr"), or `undefined` for the even default (CSS falls back to
 * `1fr 1fr`). Only returns a value for splitParallel.
 */
export function getSplitColumnsValue(doc: GridDocument): string | undefined {
  if (doc.flow?.mode !== "splitParallel") return undefined;
  const left = normalizeSplitRatio(doc.flow.splitRatio);
  if (left === SPLIT_RATIO_DEFAULT) return undefined;
  return `${left}fr ${100 - left}fr`;
}

/** Immutable setter for the splitParallel ratio (no-op unless mode is splitParallel). */
export function setDocumentSplitRatio(doc: GridDocument, ratio: number): GridDocument {
  const n = normalizeGridDocument(doc);
  if (n.flow?.mode !== "splitParallel") return n;
  const clamped = normalizeSplitRatio(ratio);
  const flow: DocumentFlow = { mode: "splitParallel" };
  if (clamped !== SPLIT_RATIO_DEFAULT) flow.splitRatio = clamped;
  const next: GridDocument = { version: 2, canvases: n.canvases, flow };
  if (n.backgroundTransition) next.backgroundTransition = n.backgroundTransition;
  return next;
}

/** Normalised background transition, or undefined for the default (none). */
function normalizeBackgroundTransition(value: unknown): DocumentBackgroundTransition | undefined {
  return value === "crossfade" ? "crossfade" : undefined;
}

/** The document's background transition (default "none"). */
export function getDocumentBackgroundTransition(doc: GridDocument): "none" | DocumentBackgroundTransition {
  return doc.backgroundTransition ?? "none";
}

/** True when the document needs `runtime/bg-crossfade.js` (crossfade + multi-canvas). */
export function documentNeedsBgCrossfadeRuntime(doc: GridDocument): boolean {
  return doc.backgroundTransition === "crossfade" && isMultiCanvas(doc);
}

/** Immutable setter for the document background transition. */
export function setDocumentBackgroundTransition(
  doc: GridDocument,
  value: "none" | DocumentBackgroundTransition,
): GridDocument {
  const n = normalizeGridDocument(doc);
  const next: GridDocument = { version: 2, canvases: n.canvases };
  if (n.flow) next.flow = n.flow;
  if (value === "crossfade") next.backgroundTransition = "crossfade";
  return next;
}

/**
 * `data-canvas-bg-*` attributes for the crossfade runtime: the canvas's resolved
 * background colour / image, so the runtime can crossfade the fixed stage to it.
 * Empty object when the canvas has no background.
 */
export function getCanvasBackgroundData(canvas: GridCanvas): Record<string, string> {
  const out: Record<string, string> = {};
  if (canvas.settings?.background) out["data-canvas-bg-color"] = canvas.settings.background;
  if (canvas.settings?.backgroundImage) out["data-canvas-bg-image"] = canvas.settings.backgroundImage;
  return out;
}

/** The document's flow mode (default vertical). */
export function getDocumentFlowMode(doc: GridDocument): FlowMode {
  return doc.flow?.mode ?? "vertical";
}

/** True when the document's flow mode needs `runtime/scroll-modes.js` (non-vertical). */
export function documentNeedsScrollModesRuntime(doc: GridDocument): boolean {
  return getDocumentFlowMode(doc) !== "vertical";
}

/** Immutable setter for the document flow mode. */
export function setDocumentFlowMode(doc: GridDocument, mode: FlowMode): GridDocument {
  const n = normalizeGridDocument(doc);
  const normalized = normalizeFlowMode(mode);
  const next: GridDocument = { version: 2, canvases: n.canvases };
  if (normalized !== "vertical") next.flow = { mode: normalized };
  // Preserve a sibling background transition across a flow-mode change.
  if (n.backgroundTransition) next.backgroundTransition = n.backgroundTransition;
  return next;
}

// ---------------------------------------------------------------------------
// Canvas / document normalization
// ---------------------------------------------------------------------------

/** Normalise one canvas's sections losslessly via the existing v1 normalizer. */
function normalizeCanvasSections(sections: unknown): GridSection[] {
  return normalizeGridPageLayout({ version: 1, sections: Array.isArray(sections) ? sections : [] })
    .sections;
}

function normalizeCanvas(raw: unknown, id: string): GridCanvas {
  const c = typeof raw === "object" && raw !== null ? (raw as Partial<GridCanvas>) : {};
  const canvas: GridCanvas = {
    id,
    sections: normalizeCanvasSections(c.sections),
  };
  const settings = normalizeCanvasSettings(c.settings);
  if (settings) canvas.settings = settings;
  return canvas;
}

/**
 * Normalises any persisted value into a v2 document.
 *
 * Accepts:
 *   - v2 `{ version: 2, canvases: [...] }`
 *   - v1 `{ version: 1, sections: [...] }`  → single canvas
 *   - bare `{ sections: [...] }`            → single canvas
 *   - a raw `GridSection[]`                 → single canvas
 *   - anything else                         → one empty canvas
 *
 * Always returns at least one canvas. Canvas ids are preserved when present and
 * unique; missing/duplicate ids are repaired. Idempotent.
 */
export function normalizeGridDocument(value: unknown): GridDocument {
  // v2 path
  if (
    typeof value === "object" &&
    value !== null &&
    (value as { version?: unknown }).version === 2 &&
    Array.isArray((value as { canvases?: unknown }).canvases)
  ) {
    const rawCanvases = (value as { canvases: unknown[] }).canvases.slice(0, MAX_CANVASES);
    const seen = new Set<string>();
    const canvases: GridCanvas[] = [];
    for (const rawCanvas of rawCanvases) {
      const rawId =
        typeof rawCanvas === "object" && rawCanvas !== null && typeof (rawCanvas as GridCanvas).id === "string"
          ? (rawCanvas as GridCanvas).id
          : "";
      const id = rawId && !seen.has(rawId) ? rawId : genCanvasId();
      seen.add(id);
      canvases.push(normalizeCanvas(rawCanvas, id));
    }
    if (canvases.length === 0) canvases.push(createDefaultCanvas());
    const flow = normalizeFlow((value as { flow?: unknown }).flow);
    const bgTransition = normalizeBackgroundTransition((value as { backgroundTransition?: unknown }).backgroundTransition);
    const doc: GridDocument = { version: 2, canvases };
    if (flow) doc.flow = flow;
    if (bgTransition) doc.backgroundTransition = bgTransition;
    // C1b (#18): preserve the opt-in double-density marker (24). Anything else ⇒
    // base density (no marker), so legacy documents are unchanged.
    if ((value as { gridDensity?: unknown }).gridDensity === 24) doc.gridDensity = 24;
    return doc;
  }

  // v1 / bare / array path → single canvas
  let sections: unknown = [];
  if (Array.isArray(value)) {
    sections = value;
  } else if (typeof value === "object" && value !== null && Array.isArray((value as { sections?: unknown }).sections)) {
    sections = (value as { sections: unknown }).sections;
  }
  return { version: 2, canvases: [normalizeCanvas({ sections }, genCanvasId())] };
}

// ---------------------------------------------------------------------------
// Flatten / queries
// ---------------------------------------------------------------------------

/** All canvases' sections concatenated in document order (for back-compat render). */
export function documentToSections(doc: GridDocument): GridSection[] {
  return doc.canvases.flatMap((c) => c.sections);
}

export function isMultiCanvas(doc: GridDocument): boolean {
  return doc.canvases.length > 1;
}

/**
 * Rebuild a document from a FLAT, same-order section list — e.g. after running
 * the page resolvers (binding/listing) over `documentToSections(doc)`. Those
 * resolvers map sections 1:1 (never add / remove / reorder), so the flat list
 * slices cleanly back into each canvas by its original section count. If the
 * counts don't line up (defensive), the original document is returned unchanged.
 *
 * This lets v2 multi-canvas pages reuse the existing flat-layout resolvers and
 * still render as segmented canvases with the resolved widget props in place.
 */
export function redistributeSectionsToDocument(
  doc: GridDocument,
  flatSections: GridSection[],
): GridDocument {
  const total = doc.canvases.reduce((n, c) => n + c.sections.length, 0);
  if (!Array.isArray(flatSections) || flatSections.length !== total) return doc;
  let cursor = 0;
  const canvases = doc.canvases.map((c) => {
    const next = flatSections.slice(cursor, cursor + c.sections.length);
    cursor += c.sections.length;
    return { ...c, sections: next };
  });
  return { ...doc, canvases };
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

export function createDefaultCanvas(): GridCanvas {
  return { id: genCanvasId(), sections: [] };
}

// ---------------------------------------------------------------------------
// Section deep-clone (for canvas duplication) — regenerate ALL ids: the section
// id, each widget's id + placement, AND every widget's internal ids (container
// panels, gallery/stats/etc. item ids) via the shared `deepCloneWidgetProps`. A
// duplicated canvas therefore shares no id with its source at any depth.
// ---------------------------------------------------------------------------

function cloneSectionWithNewIds(section: GridSection): GridSection {
  const idMap = new Map<string, string>();
  const widgets = section.widgets.map((w) => {
    const id = genId("w");
    idMap.set(w.id, id);
    return { ...w, id, props: deepCloneWidgetProps(w.type, w.props) };
  });

  const layouts: GridSection["layouts"] = {};
  for (const bp of Object.keys(section.layouts) as (keyof GridSection["layouts"])[]) {
    const arr = section.layouts[bp];
    if (!arr) continue;
    layouts[bp] = arr.map((p) => (idMap.has(p.widgetId) ? { ...p, widgetId: idMap.get(p.widgetId)! } : p));
  }

  return { ...section, id: genId("s"), widgets, layouts };
}

// ---------------------------------------------------------------------------
// Canvas operations (pure; never mutate input; always normalize first)
// ---------------------------------------------------------------------------

export function addCanvas(doc: GridDocument): GridDocument {
  const n = normalizeGridDocument(doc);
  if (n.canvases.length >= MAX_CANVASES) return n;
  return { ...n, canvases: [...n.canvases, createDefaultCanvas()] };
}

export function duplicateCanvas(doc: GridDocument, canvasId: string): GridDocument {
  const n = normalizeGridDocument(doc);
  const index = n.canvases.findIndex((c) => c.id === canvasId);
  if (index === -1 || n.canvases.length >= MAX_CANVASES) return n;
  const source = n.canvases[index];
  const copy: GridCanvas = {
    id: genCanvasId(),
    sections: source.sections.map(cloneSectionWithNewIds),
    ...(source.settings ? { settings: { ...source.settings } } : {}),
  };
  const canvases = [...n.canvases];
  canvases.splice(index + 1, 0, copy);
  return { ...n, canvases };
}

/** Removes a canvas. Never drops below one canvas (a document always has ≥1). */
export function removeCanvas(doc: GridDocument, canvasId: string): GridDocument {
  const n = normalizeGridDocument(doc);
  if (n.canvases.length <= 1) return n;
  const canvases = n.canvases.filter((c) => c.id !== canvasId);
  return canvases.length === n.canvases.length ? n : { ...n, canvases };
}

/** Moves a canvas by index delta (-1 = earlier, +1 = later). */
export function moveCanvas(doc: GridDocument, index: number, delta: number): GridDocument {
  const n = normalizeGridDocument(doc);
  const canvases = [...n.canvases];
  const target = index + delta;
  if (index < 0 || index >= canvases.length || target < 0 || target >= canvases.length) return n;
  const [moved] = canvases.splice(index, 1);
  canvases.splice(target, 0, moved);
  return { ...n, canvases };
}

export function updateCanvasSettings(
  doc: GridDocument,
  canvasId: string,
  patch: Partial<CanvasSettings>,
): GridDocument {
  const n = normalizeGridDocument(doc);
  return {
    ...n,
    canvases: n.canvases.map((c) => {
      if (c.id !== canvasId) return c;
      const merged = normalizeCanvasSettings({ ...(c.settings ?? {}), ...patch });
      const next: GridCanvas = { id: c.id, sections: c.sections };
      if (merged) next.settings = merged;
      return next;
    }),
  };
}

// ---------------------------------------------------------------------------
// Public segment style (used by the multi-canvas renderer in M1b/M2)
// ---------------------------------------------------------------------------

/** Inline style for a canvas segment: full-height (auto) or a fixed min-height. */
export function resolveCanvasSegmentStyle(canvas: GridCanvas): { minHeight: string } {
  if (canvas.settings?.heightMode === "fixed" && canvas.settings.fixedPx) {
    return { minHeight: `${canvas.settings.fixedPx}px` };
  }
  return { minHeight: "100vh" };
}

/**
 * Combined inline style for a rendered canvas: a full-height/fixed min-height
 * (multi-canvas only) plus an optional per-canvas background colour. Returns
 * `undefined` when there is nothing to apply (so single-canvas pages with no
 * background render with no extra style — byte-identical to before).
 */
export function resolveCanvasStyle(
  canvas: GridCanvas,
  multi: boolean,
):
  | { minHeight?: string; backgroundColor?: string; backgroundImage?: string; backgroundSize?: string; backgroundPosition?: string }
  | undefined {
  const style: {
    minHeight?: string;
    backgroundColor?: string;
    backgroundImage?: string;
    backgroundSize?: string;
    backgroundPosition?: string;
  } = {};
  if (multi) style.minHeight = resolveCanvasSegmentStyle(canvas).minHeight;
  if (canvas.settings?.background) style.backgroundColor = canvas.settings.background;
  if (canvas.settings?.backgroundImage) {
    style.backgroundImage = `url("${canvas.settings.backgroundImage}")`;
    style.backgroundSize = "cover";
    style.backgroundPosition = "center";
  }
  return Object.keys(style).length > 0 ? style : undefined;
}
