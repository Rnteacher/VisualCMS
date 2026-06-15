/**
 * SiteLayoutComposition — Phase X5
 *
 * Composes an optional assigned HEADER reusable component, the page layout, and
 * an optional assigned FOOTER reusable component into a single public render.
 *
 *   ┌─────────────────────────────┐
 *   │  assigned header component   │  ← site layout slot (read-only)
 *   ├─────────────────────────────┤
 *   │  page layout                 │  ← page content (componentInstance-aware)
 *   ├─────────────────────────────┤
 *   │  assigned footer component   │  ← site layout slot (read-only)
 *   └─────────────────────────────┘
 *
 * Design:
 *   - Header/footer are rendered through the SAME public renderer path
 *     (`GridPageRenderer`) by wrapping their `GridSection[]` into a layout.
 *     This keeps one code path, RGL-free.
 *   - Header/footer receive an EMPTY `reusableComponents` map: any
 *     `componentInstance` widget inside a header/footer component renders
 *     nothing. This caps nesting at one level (a slot component cannot itself
 *     embed another live component) and avoids recursive resolution. Documented
 *     as an X5 limitation.
 *   - The shared `mediaAssets` map (collected from header + page + footer +
 *     resolved page componentInstances) is passed to every layer so images
 *     resolve correctly.
 *   - Header/footer internals are read-only site chrome; there is no editor
 *     behavior here and the host page layout is never mutated.
 *
 * RGL invariant: this file renders only via GridPageRenderer (CSS Grid). It
 * never imports the editor grid library.
 */

import type { GridSection } from "@/lib/grid-cms/schema";
import type { MediaAssetMap } from "@/lib/media/media-assets";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import {
  getHeaderSlotClassName,
  getHeaderSlotDataAttributes,
  headerBehaviorNeedsRuntime,
  normalizeHeaderBehavior,
  resolveHeaderSlotStyle,
  type HeaderBehavior,
} from "@/lib/theme/header-behavior";
import { GridPageRenderer } from "./GridPageRenderer";
import { GridDocumentRenderer } from "./GridDocumentRenderer";

export function SiteLayoutComposition({
  layout,
  mediaAssets,
  reusableComponents,
  headerSections,
  footerSections,
  headerBehavior,
  pageId,
}: {
  /** The host page layout (raw or normalized). */
  layout: unknown;
  /** Shared media asset map for header + page + footer. */
  mediaAssets?: MediaAssetMap;
  /** Resolved page-level componentInstance components. */
  reusableComponents?: ReusableComponentMap;
  /** Sections of the assigned header reusable component, if any. */
  headerSections?: GridSection[];
  /** Sections of the assigned footer reusable component, if any. */
  footerSections?: GridSection[];
  /** Site-level header scroll behavior (Phase H1). Defaults to static. */
  headerBehavior?: HeaderBehavior;
  /** F4: host page id, threaded to first-party form widgets in the page body. */
  pageId?: string;
}) {
  const behavior = normalizeHeaderBehavior(headerBehavior);
  const hasHeader = Boolean(headerSections && headerSections.length > 0);
  const headerData = getHeaderSlotDataAttributes(behavior);

  return (
    <>
      {hasHeader ? (
        <div
          data-site-layout-slot="header"
          className={getHeaderSlotClassName(behavior)}
          style={resolveHeaderSlotStyle(behavior)}
          {...headerData}
        >
          <GridPageRenderer
            layout={{ version: 1, sections: headerSections }}
            mediaAssets={mediaAssets}
            reusableComponents={{}}
          />
        </div>
      ) : null}

      {/* M1b: the page body renders through the multi-canvas document renderer.
          A v1 layout normalises to a SINGLE canvas (no full-height chrome / no
          flow), so single-canvas pages are visually unchanged; v2 documents
          render their canvases as full-height segments with one runtime pass. */}
      <div data-site-layout-slot="page">
        <GridDocumentRenderer
          document={layout}
          mediaAssets={mediaAssets}
          reusableComponents={reusableComponents}
          pageId={pageId}
        />
      </div>

      {footerSections && footerSections.length > 0 ? (
        <div data-site-layout-slot="footer">
          <GridPageRenderer
            layout={{ version: 1, sections: footerSections }}
            mediaAssets={mediaAssets}
            reusableComponents={{}}
          />
        </div>
      ) : null}

      {/* H1: load the tiny header runtime ONLY for auto-hide (sticky is pure CSS). */}
      {hasHeader && headerBehaviorNeedsRuntime(behavior) ? (
        <script src="/runtime/header.js" defer />
      ) : null}
    </>
  );
}
