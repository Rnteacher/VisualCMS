"use client";

import { useEffect, useState } from "react";
import { getBreakpointColumnCount } from "@/lib/grid-cms/editor-utils";
import { resolveEditableSurfaceMaxWidthPx } from "@/lib/grid-cms/section-style";
import type {
  BreakpointName,
  GridPageLayout,
  GridSection,
  WidgetType,
} from "@/lib/grid-cms/schema";
import type { MediaAssetMap } from "@/lib/media/media-assets";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import { he } from "@/lib/i18n/he";
import { GridVisualSectionEditor } from "./GridVisualSectionEditor";

/** Canvas max-width presets per breakpoint (null = unrestricted). */
const BREAKPOINT_MAX_WIDTH_PX: Record<BreakpointName, number | null> = {
  desktop: null,
  tablet: 768,
  mobile: 390,
};

/**
 * Extra pixels added to the inner device-frame effective max-width when
 * computing the outer section CARD width on tablet and mobile breakpoints.
 *
 * On tablet/mobile the device-frame decoration (rounded corners, ring, shadow)
 * is rendered on `editableSurfaceRef`. If the section card is exactly the same
 * width as the device frame, the ring/shadow are clipped by the card's
 * `overflow-hidden`. Adding a small breathing margin keeps the decoration
 * fully visible inside the card.
 *
 * On desktop there is no device-frame decoration, so breathing room is 0 and
 * the card width equals the section's configured max-width exactly.
 *
 * Chosen values preserve the tablet (768 + 52 = 820 px) and mobile
 * (390 + 30 = 420 px) card widths from the Phase 7E implementation.
 */
const DEVICE_FRAME_CARD_BREATHING_PX: Record<BreakpointName, number> = {
  desktop: 0,
  tablet: 52, // 26 px each side
  mobile: 30, // 15 px each side
};

type Props = {
  initialLayout: GridPageLayout;
  layout?: GridPageLayout;
  onLayoutChange?: (nextLayout: GridPageLayout) => void;
  selectedWidgetId?: string | null;
  onSelectWidget?: (widgetId: string) => void;
  selectedSectionId?: string | null;
  onSelectSection?: (sectionId: string) => void;
  activeBreakpoint?: BreakpointName;
  zoom?: 100 | 75 | 50;
  variant?: "panel" | "canvas";
  /** Called when a widget is dropped onto a section from the palette. */
  onAddWidget?: (widgetType: WidgetType, sectionId: string) => void;
  mediaAssets?: MediaAssetMap;
  reusableComponents?: ReusableComponentMap;
};

export function GridVisualEditor({
  initialLayout,
  layout: controlledLayout,
  onLayoutChange,
  selectedWidgetId,
  onSelectWidget,
  selectedSectionId,
  onSelectSection,
  activeBreakpoint = "desktop",
  zoom = 100,
  variant = "panel",
  onAddWidget,
  mediaAssets,
  reusableComponents,
}: Props) {
  const [localLayout, setLocalLayout] =
    useState<GridPageLayout>(initialLayout);
  const t = he.admin.pages.detail.visualEditor;
  const fullT = he.admin.pages.detail.fullScreenEditor;
  const breakpointT = fullT.breakpointSwitcher;
  const canvasPreviewT = fullT.canvasPreview;
  const cols = getBreakpointColumnCount(activeBreakpoint);
  const maxWidthPx = BREAKPOINT_MAX_WIDTH_PX[activeBreakpoint];
  const layout = controlledLayout ?? localLayout;
  const hasSections = layout.sections.length > 0;
  const totalWidgets = layout.sections.reduce(
    (count, section) => count + section.widgets.length,
    0,
  );

  useEffect(() => {
    setLocalLayout(initialLayout);
  }, [initialLayout]);

  function handleSectionChange(sectionId: string, nextSection: GridSection) {
    const updateLayout = (current: GridPageLayout) => ({
      ...current,
      sections: current.sections.map((section) =>
        section.id === sectionId ? nextSection : section,
      ),
    });

    if (controlledLayout && onLayoutChange) {
      onLayoutChange(updateLayout(controlledLayout));
    } else {
      setLocalLayout(updateLayout);
    }
  }

  // Device frame label for canvas variant.
  const deviceFrameLabel = (() => {
    const parts: string[] = [
      breakpointT[activeBreakpoint],
      `${cols} ${canvasPreviewT.columnsLabel}`,
    ];
    if (maxWidthPx !== null) parts.push(`${maxWidthPx}px`);
    return parts.join(" · ");
  })();

  // Sections list, shared between zoomed and unzoomed render.
  const sectionsList = !hasSections ? (
    <div className="rounded-md border border-dashed border-gray-300 bg-white/80 py-8 text-center text-sm text-slate-500">
      {t.emptyState}
    </div>
  ) : (
    <div className="space-y-4">
      {layout.sections.map((section, index) => (
        <GridVisualSectionEditor
          key={section.id}
          section={section}
          sectionIndex={index}
          activeBreakpoint={activeBreakpoint}
          selectedWidgetId={selectedWidgetId}
          onSelectWidget={onSelectWidget}
          selectedSectionId={selectedSectionId}
          onSelectSection={onSelectSection}
          onSectionChange={(nextSection) =>
            handleSectionChange(section.id, nextSection)
          }
          onAddWidget={
            onAddWidget
              ? (widgetType) => onAddWidget(widgetType, section.id)
              : undefined
          }
          mediaAssets={mediaAssets}
          reusableComponents={reusableComponents}
        />
      ))}
    </div>
  );

  return (
    <section
      dir="rtl"
      className={
        variant === "canvas"
          ? "h-full min-h-0 overflow-auto p-6"
          : "space-y-4 rounded-lg border border-sky-200 bg-sky-50 p-5"
      }
      style={
        variant === "canvas"
          ? {
              // Outside-canvas workspace: very faint dots so the inner section
              // dot-grid becomes the dominant visual cue.
              backgroundImage:
                "radial-gradient(circle, rgba(0,0,0,0.06) 1px, transparent 1px)",
              backgroundSize: "28px 28px",
              backgroundColor: "#e9eaee",
            }
          : undefined
      }
    >
      {variant === "panel" ? (
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-zinc-950">{t.title}</h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-zinc-600">
              {t.dragResizeNote}
            </p>
            <p className="mt-1 text-sm font-medium text-sky-800">
              {t.allSectionsNote}
            </p>
            <p className="mt-1 text-sm font-medium text-sky-800">
              {t.desktopOnlyNote}
            </p>
            <p className="mt-2 text-sm text-zinc-700">
              {t.totalSections}: {layout.sections.length} / {t.totalWidgets}:{" "}
              {totalWidgets}
            </p>
          </div>
        </div>
      ) : null}

      {variant === "canvas" ? (
        <>
          {/* Device frame label */}
          <div className="mb-3 flex items-center gap-1.5 text-xs" dir="rtl">
            <span className="font-semibold text-slate-700">
              {deviceFrameLabel}
            </span>
            {zoom < 100 ? (
              <>
                <span className="text-slate-300">·</span>
                <span className="text-slate-500">
                  {zoom === 75 ? canvasPreviewT.zoom75 : canvasPreviewT.zoom50}
                </span>
              </>
            ) : null}
          </div>

          {/* Zoom note */}
          {zoom < 100 ? (
            <p className="mb-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-800">
              {canvasPreviewT.editingBestAt100}
            </p>
          ) : null}

          {/* Sections — each section card is independently centered to its own
              configured max-width so changing the section max-width setting in
              the inspector is immediately reflected in the canvas.
              The scale() zoom is applied to the whole column of cards.

              Per-section card width:
                effectiveMaxPx  = min(breakpointFramePx, sectionMaxWidthPx)
                                  (same value used by the inner editableSurfaceRef)
                cardMaxWidthPx  = effectiveMaxPx + DEVICE_FRAME_CARD_BREATHING_PX
                                  (adds breathing room on tablet/mobile so the
                                  device-frame ring/shadow shows inside the card)

              If effectiveMaxPx is null (section is "full" width on desktop),
              the card is unconstrained and fills the workspace — which is the
              correct behavior for a full-width section.

              RGL width-measurement is unaffected: editableSurfaceRef is a
              child of the section card and is measured independently. */}
          <div
            style={
              zoom < 100
                ? {
                    transform: `scale(${zoom / 100})`,
                    transformOrigin: "top center",
                  }
                : undefined
            }
          >
            {!hasSections ? (
              <div className="rounded-md border border-dashed border-gray-300 bg-white/80 py-8 text-center text-sm text-slate-500">
                {t.emptyState}
              </div>
            ) : (
              <div className="space-y-4">
                {layout.sections.map((section, index) => {
                  const effectiveMaxPx = resolveEditableSurfaceMaxWidthPx(
                    section.settings.maxWidth,
                    BREAKPOINT_MAX_WIDTH_PX[activeBreakpoint],
                  );
                  const cardMaxWidthPx =
                    effectiveMaxPx !== null
                      ? effectiveMaxPx +
                        DEVICE_FRAME_CARD_BREATHING_PX[activeBreakpoint]
                      : null;
                  return (
                    <div
                      key={section.id}
                      className={
                        cardMaxWidthPx !== null ? "mx-auto w-full" : undefined
                      }
                      style={
                        cardMaxWidthPx !== null
                          ? { maxWidth: cardMaxWidthPx }
                          : undefined
                      }
                    >
                      <GridVisualSectionEditor
                        section={section}
                        sectionIndex={index}
                        activeBreakpoint={activeBreakpoint}
                        selectedWidgetId={selectedWidgetId}
                        onSelectWidget={onSelectWidget}
                        selectedSectionId={selectedSectionId}
                        onSelectSection={onSelectSection}
                        onSectionChange={(nextSection) =>
                          handleSectionChange(section.id, nextSection)
                        }
                        onAddWidget={
                          onAddWidget
                            ? (widgetType) => onAddWidget(widgetType, section.id)
                            : undefined
                        }
                        mediaAssets={mediaAssets}
                        reusableComponents={reusableComponents}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : (
        sectionsList
      )}
    </section>
  );
}
