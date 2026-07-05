/**
 * editor-document.ts — the multi-canvas EDITOR envelope (Phase M1b-editor).
 *
 * The visual editor edits ONE canvas at a time as an ordinary `GridPageLayout`
 * (so the entire existing section/widget/history machinery is untouched). This
 * pure module is the "brain" that lets the other canvases + flow ride alongside
 * that single active layout:
 *
 *   - `createEnvelope`     : persisted value (v1/v2) → { document, activeIndex }
 *   - `activeLayout`       : the active canvas's sections AS a GridPageLayout
 *   - `syncActiveLayout`   : write the editor's current layout back into the
 *                            active canvas
 *   - `setActiveCanvas`    : switch active (syncing first)
 *   - `env*` canvas ops    : add/duplicate/remove/move/settings/flow on the
 *                            envelope (each syncs the current layout first)
 *   - `serializeForSave`   : **single-canvas + vertical flow → v1 `{version:1,
 *                            sections}` (LOSSLESS, byte-identical to today)**;
 *                            otherwise the v2 `GridDocument`.
 *
 * Pure: no React, no DB, no I/O. Never mutates inputs.
 */

import type { GridPageLayout } from "./schema";
import {
  addCanvas,
  documentToSections,
  duplicateCanvas,
  getDocumentFlowMode,
  isMultiCanvas,
  moveCanvas,
  normalizeGridDocument,
  removeCanvas,
  setDocumentBackgroundTransition,
  setDocumentFlowMode,
  setDocumentSplitRatio,
  updateCanvasSettings,
  type CanvasSettings,
  type DocumentBackgroundTransition,
  type FlowMode,
  type GridDocument,
} from "./document-model";
import { rescaleDocumentDensity } from "./grid-density";

export type EditorDocumentEnvelope = {
  document: GridDocument;
  /** Index of the canvas currently loaded into the editor. */
  activeIndex: number;
};

function clampIndex(index: number, length: number): number {
  if (length <= 0) return 0;
  return Math.min(Math.max(0, index), length - 1);
}

/** Build an editor envelope from any persisted value (v1/v2). */
export function createEnvelope(value: unknown, activeIndex = 0): EditorDocumentEnvelope {
  const document = normalizeGridDocument(value);
  return { document, activeIndex: clampIndex(activeIndex, document.canvases.length) };
}

/** The active canvas's sections, as the GridPageLayout the editor edits. */
export function activeLayout(env: EditorDocumentEnvelope): GridPageLayout {
  return { version: 1, sections: env.document.canvases[env.activeIndex].sections };
}

/** The active canvas's id. */
export function activeCanvasId(env: EditorDocumentEnvelope): string {
  return env.document.canvases[env.activeIndex].id;
}

/** Write the editor's current layout back into the active canvas (immutable). */
export function syncActiveLayout(
  env: EditorDocumentEnvelope,
  layout: GridPageLayout,
): EditorDocumentEnvelope {
  const canvases = env.document.canvases.map((c, i) =>
    i === env.activeIndex ? { ...c, sections: layout.sections } : c,
  );
  return { ...env, document: { ...env.document, canvases } };
}

/** Switch the active canvas (syncing the current layout back in first). */
export function setActiveCanvas(
  env: EditorDocumentEnvelope,
  layout: GridPageLayout,
  nextIndex: number,
): EditorDocumentEnvelope {
  const synced = syncActiveLayout(env, layout);
  return { ...synced, activeIndex: clampIndex(nextIndex, synced.document.canvases.length) };
}

// ---------------------------------------------------------------------------
// Canvas operations on the envelope (each syncs the current layout first).
// ---------------------------------------------------------------------------

/** Add an empty canvas after the current ones; the new canvas becomes active. */
export function envAddCanvas(
  env: EditorDocumentEnvelope,
  layout: GridPageLayout,
): EditorDocumentEnvelope {
  const synced = syncActiveLayout(env, layout);
  const document = addCanvas(synced.document);
  return { document, activeIndex: document.canvases.length - 1 };
}

/** Duplicate the active canvas; the copy (inserted right after) becomes active. */
export function envDuplicateActiveCanvas(
  env: EditorDocumentEnvelope,
  layout: GridPageLayout,
): EditorDocumentEnvelope {
  const synced = syncActiveLayout(env, layout);
  const sourceId = synced.document.canvases[synced.activeIndex].id;
  const document = duplicateCanvas(synced.document, sourceId);
  // duplicateCanvas inserts the copy at activeIndex + 1 (when it could).
  const nextIndex = document.canvases.length > synced.document.canvases.length ? synced.activeIndex + 1 : synced.activeIndex;
  return { document, activeIndex: clampIndex(nextIndex, document.canvases.length) };
}

/** Remove a canvas (never below 1); active index is clamped to stay valid. */
export function envRemoveCanvas(
  env: EditorDocumentEnvelope,
  layout: GridPageLayout,
  canvasId: string,
): EditorDocumentEnvelope {
  const synced = syncActiveLayout(env, layout);
  const removedIndex = synced.document.canvases.findIndex((c) => c.id === canvasId);
  const document = removeCanvas(synced.document, canvasId);
  if (document.canvases.length === synced.document.canvases.length) return synced; // no-op
  // If we removed at/before the active one, the active shifts left by one.
  let nextIndex = synced.activeIndex;
  if (removedIndex !== -1 && removedIndex <= synced.activeIndex) nextIndex = synced.activeIndex - 1;
  return { document, activeIndex: clampIndex(nextIndex, document.canvases.length) };
}

/** Move a canvas by index delta; the moved canvas stays active when it was active. */
export function envMoveCanvas(
  env: EditorDocumentEnvelope,
  layout: GridPageLayout,
  index: number,
  delta: number,
): EditorDocumentEnvelope {
  const synced = syncActiveLayout(env, layout);
  const document = moveCanvas(synced.document, index, delta);
  if (document === synced.document) return synced;
  const movedId = synced.document.canvases[index]?.id;
  const activeId = synced.document.canvases[synced.activeIndex]?.id;
  const keepId = synced.activeIndex === index ? movedId : activeId;
  const nextIndex = document.canvases.findIndex((c) => c.id === keepId);
  return { document, activeIndex: clampIndex(nextIndex === -1 ? synced.activeIndex : nextIndex, document.canvases.length) };
}

export function envUpdateCanvasSettings(
  env: EditorDocumentEnvelope,
  layout: GridPageLayout,
  canvasId: string,
  patch: Partial<CanvasSettings>,
): EditorDocumentEnvelope {
  const synced = syncActiveLayout(env, layout);
  return { ...synced, document: updateCanvasSettings(synced.document, canvasId, patch) };
}

export function envSetFlowMode(
  env: EditorDocumentEnvelope,
  layout: GridPageLayout,
  mode: FlowMode,
): EditorDocumentEnvelope {
  const synced = syncActiveLayout(env, layout);
  return { ...synced, document: setDocumentFlowMode(synced.document, mode) };
}

export function envSetBackgroundTransition(
  env: EditorDocumentEnvelope,
  layout: GridPageLayout,
  value: "none" | DocumentBackgroundTransition,
): EditorDocumentEnvelope {
  const synced = syncActiveLayout(env, layout);
  return { ...synced, document: setDocumentBackgroundTransition(synced.document, value) };
}

export function envSetSplitRatio(
  env: EditorDocumentEnvelope,
  layout: GridPageLayout,
  ratio: number,
): EditorDocumentEnvelope {
  const synced = syncActiveLayout(env, layout);
  return { ...synced, document: setDocumentSplitRatio(synced.document, ratio) };
}

/**
 * C1b (#18) — set the document's grid density, rescaling EVERY canvas's
 * placements (incl. the active one, synced in first) via `rescaleDocumentDensity`
 * (idempotent). The caller reloads via `loadCanvas` so the active layout's
 * rescaled placements re-seed the editor + history.
 */
export function envSetGridDensity(
  env: EditorDocumentEnvelope,
  layout: GridPageLayout,
  target: 12 | 24,
): EditorDocumentEnvelope {
  const synced = syncActiveLayout(env, layout);
  return { ...synced, document: rescaleDocumentDensity(synced.document, target) };
}

// ---------------------------------------------------------------------------
// Save serialization — the lossless single-canvas property.
// ---------------------------------------------------------------------------

/**
 * Produce the value to persist. A single-canvas, vertical-flow document is saved
 * as a **v1 `{ version: 1, sections }`** — byte-identical to the pre-multi-canvas
 * format — so existing pages never change shape. Multi-canvas or non-vertical
 * flow documents are saved as the **v2 `GridDocument`**.
 */
export function serializeForSave(
  env: EditorDocumentEnvelope,
  layout: GridPageLayout,
): GridPageLayout | GridDocument {
  const synced = syncActiveLayout(env, layout);
  const doc = synced.document;
  if (!isMultiCanvas(doc) && getDocumentFlowMode(doc) === "vertical") {
    return { version: 1, sections: doc.canvases[0].sections };
  }
  return doc;
}

/** All canvases' sections flattened (e.g. for save-time validation passes). */
export function envAllSections(env: EditorDocumentEnvelope, layout: GridPageLayout) {
  return documentToSections(syncActiveLayout(env, layout).document);
}
