/**
 * ComponentInstanceWidget — renders a reusable component source read-only
 * inside a host page widget cell.
 *
 * Phase X3 scope:
 *   - The component's inner layout is rendered as a read-only, CSS Grid–based
 *     composition inside the outer widget bounds. No RGL, no editing.
 *   - Inner widgets are NOT individually selectable or editable from the
 *     host page. The whole unit moves/resizes as one outer grid item.
 *   - If the component cannot be resolved (missing componentId, not in map,
 *     failed validation), a neutral placeholder is shown instead.
 *   - Nested componentInstance widgets within a component layout are rendered
 *     as placeholders (depth cap at 1) to prevent infinite recursion.
 *   - Media assets inside component layouts are resolved when the server caller
 *     collects IDs from both host and component layouts and passes one shared
 *     MediaAssetMap.
 *   - The component editor route is deferred to Phase X4.
 *
 * RGL invariant:
 *   This file must NEVER import the editor grid library.
 *   The public renderer is RGL-free.
 */

import type { CSSProperties } from "react";
import type { MediaAssetMap } from "@/lib/media/media-assets";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import type { GridSection, WidgetPlacement } from "@/lib/grid-cms/schema";
import { getPlacementForWidget } from "../responsive-placement";
import type { BreakpointName } from "@/lib/grid-cms/schema";
import {
  getSectionBackgroundClass,
  getSectionBackgroundStyle,
  getSectionMaxWidthClass,
  getSectionPaddingYClass,
  getSectionPaddingXClass,
} from "@/lib/grid-cms/section-style";
import { getSpacerMinHeightPx } from "@/lib/grid-cms/foundation-widgets";

// ---------------------------------------------------------------------------
// Inner widget renderer (depth-capped, no RGL)
// ---------------------------------------------------------------------------

/**
 * Lazy import of WidgetRenderer is not needed — we import it directly since
 * there is no circular dependency risk: ComponentInstanceWidget is only
 * imported by WidgetRenderer which guards depth before calling this.
 *
 * The import is placed here (not at module top) to make the dependency explicit
 * and reviewable.
 */
// WidgetRenderer is imported below to avoid a top-level circular reference
// visible to bundler analysis — the actual runtime dependency is intentional
// and safe because depth is always <= 1 at the call site.
import { WidgetRenderer } from "../WidgetRenderer";

// ---------------------------------------------------------------------------
// Placement style helper (mirrors SectionRenderer)
// ---------------------------------------------------------------------------

function getPlacementStyle(
  placement: WidgetPlacement,
  widgetType?: string,
): CSSProperties {
  const base: CSSProperties = {
    gridColumn: `${placement.col} / span ${placement.colSpan}`,
    gridRow: `${placement.row} / span ${placement.rowSpan}`,
  };
  // X7K-Fix: spacers nested inside a linked unit (hero/cta/footer/component)
  // also get their height from the grid frame (rowSpan), not from props.size.
  if (widgetType === "spacer") {
    base.minHeight = getSpacerMinHeightPx(placement.rowSpan);
  }
  return base;
}

// ---------------------------------------------------------------------------
// ComponentSectionRenderer — renders one section of a component read-only
// ---------------------------------------------------------------------------

function ComponentSectionRenderer({
  section,
  mediaAssets,
  depth,
}: {
  section: GridSection;
  mediaAssets?: MediaAssetMap;
  /** Current depth (always >= 1 when called from ComponentInstanceWidget). */
  depth: number;
}) {
  return (
    <div
      className={`${getSectionBackgroundClass(section.settings.background)} ${getSectionPaddingYClass(section.settings.paddingY)}`}
      style={getSectionBackgroundStyle(section.settings.background)}
    >
      <div
        className={`mx-auto w-full ${getSectionPaddingXClass(section.settings.paddingX)} ${getSectionMaxWidthClass(section.settings.maxWidth)}`}
      >
        <div
          dir="ltr"
          className="grid grid-cols-4 md:grid-cols-8 lg:grid-cols-12"
          style={{ gap: "var(--cms-grid-gap, 1rem)" }}
        >
          {section.widgets.map((widget) => (
            <div className="contents" key={widget.id}>
              {/* Mobile */}
              <ComponentWidgetCell
                breakpoint="mobile"
                className="block md:hidden"
                section={section}
                widgetId={widget.id}
                widgetType={widget.type}
              >
                <WidgetRenderer
                  widget={widget}
                  mediaAssets={mediaAssets}
                  reusableComponents={{}}
                  depth={depth}
                />
              </ComponentWidgetCell>
              {/* Tablet */}
              <ComponentWidgetCell
                breakpoint="tablet"
                className="hidden md:block lg:hidden"
                section={section}
                widgetId={widget.id}
                widgetType={widget.type}
              >
                <WidgetRenderer
                  widget={widget}
                  mediaAssets={mediaAssets}
                  reusableComponents={{}}
                  depth={depth}
                />
              </ComponentWidgetCell>
              {/* Desktop */}
              <ComponentWidgetCell
                breakpoint="desktop"
                className="hidden lg:block"
                section={section}
                widgetId={widget.id}
                widgetType={widget.type}
              >
                <WidgetRenderer
                  widget={widget}
                  mediaAssets={mediaAssets}
                  reusableComponents={{}}
                  depth={depth}
                />
              </ComponentWidgetCell>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function ComponentWidgetCell({
  breakpoint,
  className,
  section,
  widgetId,
  widgetType,
  children,
}: {
  breakpoint: BreakpointName;
  className: string;
  section: GridSection;
  widgetId: string;
  widgetType?: string;
  children: React.ReactNode;
}) {
  const placement = getPlacementForWidget(section, widgetId, breakpoint);
  return (
    <div
      dir="rtl"
      className={className}
      style={placement ? getPlacementStyle(placement, widgetType) : undefined}
    >
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// ComponentInstanceWidget (public API)
// ---------------------------------------------------------------------------

/**
 * Props for ComponentInstanceWidget.
 *
 * @param componentId   - UUID of the reusable component to render.
 * @param label         - Editor-only label shown in placeholder when unresolved.
 * @param reusableComponents - Map of resolved components (from GridPageRenderer).
 * @param mediaAssets   - Shared asset map passed through to inner widgets.
 * @param depth         - Recursion guard. Must be 0 when called from the host
 *                        page. ComponentInstanceWidget increments depth to 1
 *                        before rendering inner widgets so nested
 *                        componentInstance widgets become placeholders.
 */
export function ComponentInstanceWidget({
  componentId,
  label,
  reusableComponents,
  mediaAssets,
  depth = 0,
}: {
  componentId?: string;
  label?: string;
  reusableComponents: ReusableComponentMap;
  mediaAssets?: MediaAssetMap;
  depth?: number;
}) {
  // Recursion guard: nested componentInstance is always rendered as placeholder.
  // This path is not reachable in normal use because WidgetRenderer passes
  // depth=1 to inner renders and the empty map, but is included defensively.
  if (depth >= 1) {
    return <ComponentInstancePlaceholder label={label ?? componentId} isNested />;
  }

  if (!componentId || componentId.trim() === "") {
    return <ComponentInstancePlaceholder label={label} isMissing />;
  }

  const component = reusableComponents[componentId];
  if (!component) {
    return (
      <ComponentInstancePlaceholder
        label={label ?? componentId}
        isMissing
      />
    );
  }

  // Render each section of the component's layout (depth + 1 so any nested
  // componentInstance widgets within the component become placeholders).
  //
  // "Read-only" here means the host page cannot EDIT the component's internals —
  // it is NOT a visual lock. On the public site the resolved content must be
  // fully interactive (links, buttons, nav, mailto/tel all clickable), so this
  // wrapper must never disable pointer interaction. The editor seals the
  // preview separately via a dedicated sealing wrapper inside
  // EditorComponentInstanceFrame, so editor locking is unaffected by this path.
  return (
    <div data-component-id={componentId} data-component-name={component.name}>
      {component.layoutJson.map((section) => (
        <ComponentSectionRenderer
          key={section.id}
          section={section}
          mediaAssets={mediaAssets}
          depth={depth + 1}
        />
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Placeholder — shown when component is missing or not yet assigned
// ---------------------------------------------------------------------------

function ComponentInstancePlaceholder({
  label,
  isMissing = false,
  isNested = false,
}: {
  label?: string;
  isMissing?: boolean;
  isNested?: boolean;
}) {
  if (isNested) {
    // Nested component instances are silently suppressed in public renderer.
    return null;
  }

  if (isMissing) {
    // Public renderer: render nothing (no placeholder visible to visitors).
    // Editor canvas will show the label from the inspector instead.
    return null;
  }

  return null;
}
