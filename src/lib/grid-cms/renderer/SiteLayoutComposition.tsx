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

import type { CSSProperties } from "react";
import type { GridSection } from "@/lib/grid-cms/schema";
import type { MediaAssetMap } from "@/lib/media/media-assets";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import { GridPageRenderer } from "./GridPageRenderer";

const SLOT_STYLE: CSSProperties = {};

export function SiteLayoutComposition({
  layout,
  mediaAssets,
  reusableComponents,
  headerSections,
  footerSections,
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
}) {
  return (
    <>
      {headerSections && headerSections.length > 0 ? (
        <div data-site-layout-slot="header" style={SLOT_STYLE}>
          <GridPageRenderer
            layout={{ version: 1, sections: headerSections }}
            mediaAssets={mediaAssets}
            reusableComponents={{}}
          />
        </div>
      ) : null}

      <div data-site-layout-slot="page">
        <GridPageRenderer
          layout={layout}
          mediaAssets={mediaAssets}
          reusableComponents={reusableComponents}
        />
      </div>

      {footerSections && footerSections.length > 0 ? (
        <div data-site-layout-slot="footer" style={SLOT_STYLE}>
          <GridPageRenderer
            layout={{ version: 1, sections: footerSections }}
            mediaAssets={mediaAssets}
            reusableComponents={{}}
          />
        </div>
      ) : null}
    </>
  );
}
