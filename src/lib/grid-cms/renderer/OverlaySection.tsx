import type { MediaAssetMap } from "@/lib/media/media-assets";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import type { GridSection } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";
import { overlayModeClass, type SectionOverlayMode } from "@/lib/grid-cms/section-overlay";
import { SectionRenderer } from "./SectionRenderer";

/**
 * OverlaySection — wraps a top-level section as a page-level overlay (#14, modal
 * / off-canvas). The wrapper owns the anchor `id` so CSS `:target` opens it with
 * ZERO JS (a link to `#<anchorId>` opens; the backdrop/close links to `#` close).
 * `runtime/modal.js` adds ESC / scroll-lock / focus on top. The inner section is
 * rendered WITHOUT its anchor id (the wrapper owns it ⇒ no duplicate id).
 */
export function OverlaySection({
  section,
  mode,
  anchorId,
  mediaAssets,
  reusableComponents,
  pageId,
  density = 12,
}: {
  section: GridSection;
  mode: SectionOverlayMode;
  anchorId: string;
  mediaAssets?: MediaAssetMap;
  reusableComponents?: ReusableComponentMap;
  pageId?: string;
  density?: 12 | 24;
}) {
  const t = he.admin.pages.detail.structuredEditor.sectionSettings;
  // Strip the anchor id from the inner section so only the wrapper carries it.
  const innerSection: GridSection = {
    ...section,
    settings: { ...section.settings, anchorId: undefined },
  };

  return (
    <div
      id={anchorId}
      className={`vc-overlay ${overlayModeClass(mode)}`}
      role="dialog"
      aria-modal="true"
      aria-label={t.overlayDialogLabel}
    >
      {/* Backdrop: a link to `#` closes the overlay (zero-JS). */}
      <a href="#" className="vc-overlay-backdrop" aria-label={t.overlayClose} tabIndex={-1} />
      <div className="vc-overlay-panel" tabIndex={-1}>
        <a href="#" className="vc-overlay-close" aria-label={t.overlayClose}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </a>
        <SectionRenderer
          section={innerSection}
          mediaAssets={mediaAssets}
          reusableComponents={reusableComponents}
          pageId={pageId}
          density={density}
        />
      </div>
    </div>
  );
}
