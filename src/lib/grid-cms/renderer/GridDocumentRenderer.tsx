/**
 * GridDocumentRenderer — public render for a multi-canvas document (M1b/M2).
 *
 * Renders a v2 `GridDocument` as ordered canvases. Each canvas is a segment that
 * renders through the EXISTING `GridPageRenderer` (RGL-free) with its runtime
 * scripts SUPPRESSED; this component then injects the public runtimes ONCE over
 * all canvases' sections (no double-initialised runtimes) plus, for non-vertical
 * flow modes, `runtime/scroll-modes.js`.
 *
 * Degradation (M2): every flow mode degrades to a readable, top-to-bottom
 * vertical document with JS off — horizontal/split are progressive enhancements
 * layered on by the runtime; the SSR markup is always a vertical stack.
 *
 * Single-canvas documents render as a single segment (no full-height chrome), so
 * a v1 layout wrapped to one canvas looks like the normal page body.
 *
 * RGL invariant: renders only via GridPageRenderer (CSS Grid); never imports the
 * editor grid library.
 */

import type { CSSProperties } from "react";
import type { MediaAssetMap } from "@/lib/media/media-assets";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import {
  documentHasViewportCanvasEntrance,
  documentNeedsBgCrossfadeRuntime,
  documentNeedsScrollModesRuntime,
  documentToSections,
  getCanvasBackgroundData,
  getCanvasEntranceClassName,
  getCanvasEntranceDataAttributes,
  getDocumentFlowMode,
  getSplitColumnsValue,
  isMultiCanvas,
  normalizeGridDocument,
  resolveCanvasStyle,
} from "@/lib/grid-cms/document-model";
import { GridPageRenderer } from "./GridPageRenderer";
import { RuntimeScripts } from "./RuntimeScripts";
import { getGridDensity } from "../grid-density";

export function GridDocumentRenderer({
  document,
  mediaAssets,
  reusableComponents,
  pageId,
}: {
  /** The document (raw v1/v2 or normalized). */
  document: unknown;
  mediaAssets?: MediaAssetMap;
  reusableComponents?: ReusableComponentMap;
  /** F4: host page id, threaded to first-party form widgets (see WidgetRenderer). */
  pageId?: string;
}) {
  const doc = normalizeGridDocument(document);
  const mode = getDocumentFlowMode(doc);
  const multi = isMultiCanvas(doc);
  const allSections = documentToSections(doc);
  const bgCrossfade = documentNeedsBgCrossfadeRuntime(doc);
  // M2: a non-default splitParallel ratio drives the grid columns via a CSS var
  // (inert until the runtime activates the 2-column layout; CSS falls back to 1fr 1fr).
  const splitCols = getSplitColumnsValue(doc);
  // C1b (#18): the document's grid density (12 base / 24 dense) for the top-level grid.
  const density = getGridDensity(doc);

  if (allSections.length === 0) return null;

  return (
    <div
      className={`grid-cms-document grid-cms-flow-${mode}`}
      data-flow-mode={mode}
      data-multi-canvas={multi ? "true" : undefined}
      {...(bgCrossfade ? { "data-bg-crossfade": "" } : {})}
      style={splitCols ? ({ "--cms-split-cols": splitCols } as CSSProperties) : undefined}
    >
      {/* M2 — fixed background stage for the crossfade. Invisible until the
          runtime activates it (canvas backgrounds stay opaque with JS off), so
          this is purely additive. Two layers alternate to crossfade smoothly. */}
      {bgCrossfade ? (
        <div className="grid-cms-bg-stage" aria-hidden="true">
          <div className="grid-cms-bg-layer" data-bg-layer="0" />
          <div className="grid-cms-bg-layer" data-bg-layer="1" />
        </div>
      ) : null}

      {doc.canvases.map((canvas, index) => (
        <section
          key={canvas.id}
          id={`canvas-${canvas.id}`}
          data-canvas={canvas.id}
          data-canvas-index={index}
          className={["grid-cms-canvas", getCanvasEntranceClassName(canvas)].filter(Boolean).join(" ")}
          style={resolveCanvasStyle(canvas, multi)}
          {...getCanvasEntranceDataAttributes(canvas)}
          {...(bgCrossfade ? getCanvasBackgroundData(canvas) : {})}
        >
          <GridPageRenderer
            layout={{ version: 1, sections: canvas.sections }}
            mediaAssets={mediaAssets}
            reusableComponents={reusableComponents}
            suppressRuntimeScripts
            pageId={pageId}
            density={density}
          />
        </section>
      ))}

      {/* Multi-canvas page indicators ("side page numbers") — pure anchor links
          to each canvas. Zero JS (native anchor scroll). */}
      {multi ? (
        <nav className="grid-cms-canvas-indicators" aria-label="canvas navigation">
          {doc.canvases.map((canvas, index) => (
            <a
              key={canvas.id}
              href={`#canvas-${canvas.id}`}
              className="grid-cms-canvas-dot"
              aria-label={canvas.settings?.name || `${index + 1}`}
            >
              <span>{index + 1}</span>
            </a>
          ))}
        </nav>
      ) : null}

      {/* Single document-level runtime pass over ALL canvases' sections. A
          viewport-triggered canvas entrance lives in canvas settings (not in any
          section), so force-load the animations runtime for it. */}
      <RuntimeScripts
        sections={allSections}
        extraAnimation={documentHasViewportCanvasEntrance(doc)}
      />

      {/* M2: scroll-modes runtime ONLY for non-vertical flow (enhancement). */}
      {documentNeedsScrollModesRuntime(doc) ? (
        <script src="/runtime/scroll-modes.js" defer />
      ) : null}

      {/* M2: background-crossfade runtime ONLY when the document opts in. */}
      {bgCrossfade ? <script src="/runtime/bg-crossfade.js" defer /> : null}
    </div>
  );
}
