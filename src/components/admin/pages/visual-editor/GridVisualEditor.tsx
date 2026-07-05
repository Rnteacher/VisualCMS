"use client";

import { useEffect, useState } from "react";
import {
  type WidgetDropCell,
  type WidgetPartialProps,
} from "@/lib/grid-cms/editor-utils";
import type { DesignStyle } from "@/lib/grid-cms/design-style";
import { colsForBreakpoint } from "@/lib/grid-cms/grid-density";
import { resolveEditableSurfaceMaxWidthPx } from "@/lib/grid-cms/section-style";
import type { DesignUnitCanvasProfile } from "@/lib/grid-cms/design-unit-profiles";
import { resolveEditorCanvasFrame } from "@/lib/grid-cms/editor-canvas-frame";
import { formatZoom, zoomScale } from "@/lib/grid-cms/editor-zoom";
import type {
  BreakpointName,
  GridPageLayout,
  GridSection,
  WidgetType,
} from "@/lib/grid-cms/schema";
import type { MediaAssetMap } from "@/lib/media/media-assets";
import type {
  ReusableComponent,
  ReusableComponentMap,
} from "@/lib/content-engine/reusable-component-db-types";
import { he } from "@/lib/i18n/he";
import { GridVisualSectionEditor } from "./GridVisualSectionEditor";
import { LockedSlotPreview } from "./LockedSlotPreview";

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
  /** Discrete, undoable duplicate/delete of a specific widget (canvas actions). */
  onDuplicateWidget?: (widgetId: string) => void;
  onDeleteWidget?: (widgetId: string) => void;
  /** Opens the inspector Advanced tab for a widget (toolbar "advanced" action). */
  onOpenAdvanced?: (widgetId: string) => void;
  /** Discrete, undoable props update for a specific widget (on-canvas editing). */
  onUpdateWidgetProps?: (widgetId: string, props: WidgetPartialProps) => void;
  /** Discrete, undoable style / preset updates (contextual design toolbar). */
  onUpdateWidgetStyle?: (widgetId: string, style: Partial<DesignStyle> | undefined) => void;
  onUpdateWidgetPreset?: (widgetId: string, presetId: string | undefined) => void;
  selectedSectionId?: string | null;
  onSelectSection?: (sectionId: string) => void;
  activeBreakpoint?: BreakpointName;
  zoom?: number;
  /** C1b (#18): the page grid density (12 base / 24 dense). Default 12. */
  density?: 12 | 24;
  variant?: "panel" | "canvas";
  /** Design-unit canvas profile (X7C) — drives editor frame sizing + label. */
  canvasProfile?: DesignUnitCanvasProfile;
  /** Called when a widget is dropped onto a section from the palette. */
  onAddWidget?: (
    widgetType: WidgetType,
    sectionId: string,
    dropCell?: WidgetDropCell,
  ) => void;
  /** Called when a reusable component tile is dropped onto a section (X8H). */
  onDropComponent?: (componentId: string, name: string, sectionId: string) => void;
  /** Alt-drop variant (Phase L1): insert an editable local copy. */
  onDropComponentCopy?: (componentId: string, name: string, sectionId: string) => void;
  mediaAssets?: MediaAssetMap;
  reusableComponents?: ReusableComponentMap;
  siteLayoutSlots?: {
    header?: ReusableComponent;
    footer?: ReusableComponent;
  };
};

export function GridVisualEditor({
  initialLayout,
  layout: controlledLayout,
  onLayoutChange,
  selectedWidgetId,
  onSelectWidget,
  onDuplicateWidget,
  onDeleteWidget,
  onOpenAdvanced,
  onUpdateWidgetProps,
  onUpdateWidgetStyle,
  onUpdateWidgetPreset,
  selectedSectionId,
  onSelectSection,
  activeBreakpoint = "desktop",
  zoom = 100,
  density = 12,
  variant = "panel",
  canvasProfile,
  onAddWidget,
  onDropComponent,
  onDropComponentCopy,
  mediaAssets,
  reusableComponents,
  siteLayoutSlots,
}: Props) {
  const [localLayout, setLocalLayout] =
    useState<GridPageLayout>(initialLayout);
  const t = he.admin.pages.detail.visualEditor;
  const fullT = he.admin.pages.detail.fullScreenEditor;
  const breakpointT = fullT.breakpointSwitcher;
  const canvasPreviewT = fullT.canvasPreview;
  const slotT = fullT.siteLayoutSlots;
  const cols = colsForBreakpoint(activeBreakpoint, density);

  // X7C — resolve the editor canvas frame from the design-unit profile. The
  // frame's effective max-width replaces the old per-breakpoint device cap, so
  // the canvas is now driven by the profile (e.g. component is narrower than a
  // full page). Falls back to page-full when no profile is provided.
  const canvasFrame = resolveEditorCanvasFrame(canvasProfile, activeBreakpoint);
  const maxWidthPx = canvasFrame.maxWidthPx;
  // Locked Header/Footer slot card width mirrors the body section card width:
  // the frame cap plus the same device-frame breathing room, so locked slots
  // align with the page body on tablet/mobile (null = unconstrained on desktop).
  const slotCardMaxWidthPx =
    canvasFrame.maxWidthPx !== null
      ? canvasFrame.maxWidthPx + DEVICE_FRAME_CARD_BREATHING_PX[activeBreakpoint]
      : null;
  const canvasLabelMap = he.admin.designUnits.canvasLabels as Record<
    string,
    string
  >;
  const canvasProfileLabel = canvasProfile
    ? (canvasLabelMap[canvasFrame.labelKey] ?? he.admin.designUnits.canvasLabel)
    : undefined;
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
          density={density}
          selectedWidgetId={selectedWidgetId}
          onSelectWidget={onSelectWidget}
          onDuplicateWidget={onDuplicateWidget}
          onDeleteWidget={onDeleteWidget}
          onOpenAdvanced={onOpenAdvanced}
          onUpdateWidgetProps={onUpdateWidgetProps}
          onUpdateWidgetStyle={onUpdateWidgetStyle}
          onUpdateWidgetPreset={onUpdateWidgetPreset}
          selectedSectionId={selectedSectionId}
          onSelectSection={onSelectSection}
          onSectionChange={(nextSection) =>
            handleSectionChange(section.id, nextSection)
          }
          onAddWidget={
            onAddWidget
              ? (widgetType, dropCell) =>
                  onAddWidget(widgetType, section.id, dropCell)
              : undefined
          }
          onDropComponent={
            onDropComponent
              ? (componentId, name) =>
                  onDropComponent(componentId, name, section.id)
              : undefined
          }
          onDropComponentCopy={
            onDropComponentCopy
              ? (componentId, name) =>
                  onDropComponentCopy(componentId, name, section.id)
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
            {canvasProfileLabel ? (
              <>
                <span className="inline-flex items-center rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                  {canvasProfileLabel}
                </span>
                <span className="text-slate-300">·</span>
              </>
            ) : null}
            <span className="font-semibold text-slate-700">
              {deviceFrameLabel}
            </span>
            {zoom !== 100 ? (
              <>
                <span className="text-slate-300">·</span>
                <span className="text-slate-500">{formatZoom(zoom)}</span>
              </>
            ) : null}
          </div>

          {/* Zoom note — editing is most precise at 100%. */}
          {zoom !== 100 ? (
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
              zoom !== 100
                ? {
                    transform: `scale(${zoomScale(zoom)})`,
                    transformOrigin: "top center",
                  }
                : undefined
            }
          >
            <div className="space-y-4">
              {siteLayoutSlots?.header ? (
                <SiteLayoutSlotPreview
                  slot="header"
                  component={siteLayoutSlots.header}
                  mediaAssets={mediaAssets}
                  activeBreakpoint={activeBreakpoint}
                  contentMaxWidthPx={canvasFrame.maxWidthPx}
                  cardMaxWidthPx={slotCardMaxWidthPx}
                  label={slotT.headerLabel}
                  lockedLabel={slotT.lockedLabel}
                  editLabel={slotT.editComponent}
                />
              ) : null}
              {!hasSections ? (
                <div className="rounded-md border border-dashed border-gray-300 bg-white/80 py-8 text-center text-sm text-slate-500">
                  {t.emptyState}
                </div>
              ) : null}
              {layout.sections.map((section, index) => {
                const effectiveMaxPx = resolveEditableSurfaceMaxWidthPx(
                  section.settings.maxWidth,
                  canvasFrame.maxWidthPx,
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
                      density={density}
                      frameMaxWidthPx={canvasFrame.maxWidthPx}
                      showDeviceFrame={canvasFrame.showDeviceChrome}
                      frameMinHeightPx={canvasFrame.minHeightPx}
                      selectedWidgetId={selectedWidgetId}
                      onSelectWidget={onSelectWidget}
                      onDuplicateWidget={onDuplicateWidget}
                      onDeleteWidget={onDeleteWidget}
                      onOpenAdvanced={onOpenAdvanced}
                      onUpdateWidgetProps={onUpdateWidgetProps}
                      onUpdateWidgetStyle={onUpdateWidgetStyle}
                      onUpdateWidgetPreset={onUpdateWidgetPreset}
                      selectedSectionId={selectedSectionId}
                      onSelectSection={onSelectSection}
                      onSectionChange={(nextSection) =>
                        handleSectionChange(section.id, nextSection)
                      }
                      onAddWidget={
                        onAddWidget
                          ? (widgetType, dropCell) =>
                              onAddWidget(widgetType, section.id, dropCell)
                          : undefined
                      }
                      onDropComponent={
                        onDropComponent
                          ? (componentId, name) =>
                              onDropComponent(componentId, name, section.id)
                          : undefined
                      }
                      onDropComponentCopy={
                        onDropComponentCopy
                          ? (componentId, name) =>
                              onDropComponentCopy(componentId, name, section.id)
                          : undefined
                      }
                      mediaAssets={mediaAssets}
                      reusableComponents={reusableComponents}
                    />
                  </div>
                );
              })}
              {siteLayoutSlots?.footer ? (
                <SiteLayoutSlotPreview
                  slot="footer"
                  component={siteLayoutSlots.footer}
                  mediaAssets={mediaAssets}
                  activeBreakpoint={activeBreakpoint}
                  contentMaxWidthPx={canvasFrame.maxWidthPx}
                  cardMaxWidthPx={slotCardMaxWidthPx}
                  label={slotT.footerLabel}
                  lockedLabel={slotT.lockedLabel}
                  editLabel={slotT.editComponent}
                  />
              ) : null}
            </div>
          </div>
        </>
      ) : (
        sectionsList
      )}
    </section>
  );
}

function SiteLayoutSlotPreview({
  slot,
  component,
  mediaAssets,
  activeBreakpoint,
  contentMaxWidthPx,
  cardMaxWidthPx,
  label,
  lockedLabel,
  editLabel,
}: {
  slot: "header" | "footer";
  component: ReusableComponent;
  mediaAssets?: MediaAssetMap;
  /** Editor breakpoint the locked slot must render at (matches the page body). */
  activeBreakpoint: BreakpointName;
  /** Inner content cap (px) — matches the body editable surface; null = none. */
  contentMaxWidthPx: number | null;
  /** Outer card cap (px) — matches the body section card; null = none. */
  cardMaxWidthPx: number | null;
  label: string;
  lockedLabel: string;
  editLabel: string;
}) {
  return (
    <div
      data-editor-site-layout-slot={slot}
      className="mx-auto w-full overflow-hidden rounded-md border border-dashed border-slate-300 bg-slate-50 shadow-sm"
      style={cardMaxWidthPx !== null ? { maxWidth: cardMaxWidthPx } : undefined}
      onClick={(event) => event.stopPropagation()}
      onMouseDown={(event) => event.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-3 py-2 text-xs">
        <div className="min-w-0">
          <p className="font-semibold text-slate-800">{label}</p>
          <p className="truncate text-[11px] text-slate-500">
            {component.name}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
            {lockedLabel}
          </span>
          <a
            href={`/admin/components/${encodeURIComponent(component.id)}?from=site-layout`}
            className="rounded border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
            onClick={(event) => event.stopPropagation()}
          >
            {editLabel}
          </a>
        </div>
      </div>
      <div className="pointer-events-none bg-white opacity-90">
        <div
          className="mx-auto w-full"
          style={
            contentMaxWidthPx !== null
              ? { maxWidth: contentMaxWidthPx }
              : undefined
          }
        >
          {/* Editor-only, read-only, single-breakpoint render so the locked slot
              reflows with the editor breakpoint (X7G-Editor-Slot-Responsive-Fix).
              Not the public GridPageRenderer (which is viewport-driven). */}
          <LockedSlotPreview
            sections={component.layoutJson}
            activeBreakpoint={activeBreakpoint}
            mediaAssets={mediaAssets}
          />
        </div>
      </div>
    </div>
  );
}
