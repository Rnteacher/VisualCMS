import type { MediaAssetMap } from "@/lib/media/media-assets";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import { normalizeGridPageLayout } from "@/lib/grid-cms/validate";
import { getActiveSectionOverlay } from "@/lib/grid-cms/section-overlay";
import { SectionRenderer } from "./SectionRenderer";
import { OverlaySection } from "./OverlaySection";
import { RuntimeScripts } from "./RuntimeScripts";

export function GridPageRenderer({
  layout,
  mediaAssets,
  reusableComponents,
  suppressRuntimeScripts = false,
  pageId,
  density = 12,
}: {
  layout: unknown;
  mediaAssets?: MediaAssetMap;
  /**
   * Map of resolved reusable components, keyed by component ID.
   * Built by `resolveReusableComponents` in `src/lib/cms/reusable-components.ts`
   * and passed in from the preview page or server route before render.
   * When absent, `componentInstance` widgets render nothing (safe placeholder).
   */
  reusableComponents?: ReusableComponentMap;
  /**
   * M1b: when true, skip the public-runtime <script> tags. The multi-canvas
   * `GridDocumentRenderer` sets this and injects the runtimes ONCE over all
   * canvases' sections (avoiding duplicate/ double-initialised runtimes).
   */
  suppressRuntimeScripts?: boolean;
  /** F4: page id threaded to first-party form widgets (see WidgetRenderer). */
  pageId?: string;
  /** C1b (#18): the page grid's column density (12 base / 24 dense). */
  density?: 12 | 24;
}) {
  const normalizedLayout = normalizeGridPageLayout(layout);

  if (normalizedLayout.sections.length === 0) {
    return null;
  }

  return (
    <div className="grid-cms-page">
      {normalizedLayout.sections.map((section) => {
        // #14 — a top-level section marked as an overlay (with a valid anchor id)
        // renders as a page-level modal / off-canvas instead of inline.
        const overlay = getActiveSectionOverlay(section.settings);
        if (overlay) {
          return (
            <OverlaySection
              key={section.id}
              section={section}
              mode={overlay.mode}
              anchorId={overlay.anchorId}
              mediaAssets={mediaAssets}
              reusableComponents={reusableComponents}
              pageId={pageId}
              density={density}
            />
          );
        }
        return (
          <SectionRenderer
            key={section.id}
            section={section}
            mediaAssets={mediaAssets}
            reusableComponents={reusableComponents}
            pageId={pageId}
            density={density}
          />
        );
      })}
      {suppressRuntimeScripts ? null : (
        <RuntimeScripts sections={normalizedLayout.sections} />
      )}
    </div>
  );
}
