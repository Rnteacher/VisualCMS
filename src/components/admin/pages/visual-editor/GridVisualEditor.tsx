"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getBreakpointColumnCount } from "@/lib/grid-cms/editor-utils";
import type { BreakpointName, GridPageLayout, GridSection } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";
import { GridVisualSectionEditor } from "./GridVisualSectionEditor";

/** Canvas max-width presets per breakpoint (null = unrestricted). */
const BREAKPOINT_MAX_WIDTH_PX: Record<BreakpointName, number | null> = {
  desktop: null,
  tablet: 768,
  mobile: 390,
};

type SaveStatus = "idle" | "saving" | "success" | "error";

type Props = {
  pageId: string;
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
  hideSaveControls?: boolean;
};

export function GridVisualEditor({
  pageId,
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
  hideSaveControls = false,
}: Props) {
  const router = useRouter();
  const [localLayout, setLocalLayout] =
    useState<GridPageLayout>(initialLayout);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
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
    setSaveStatus("idle");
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

    setSaveStatus("idle");
  }

  async function handleSave() {
    setSaveStatus("saving");

    try {
      const response = await fetch(`/admin/pages/${pageId}/layout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ layout }),
      });
      const result = (await response.json()) as { ok?: boolean };

      if (!response.ok || !result.ok) {
        setSaveStatus("error");
        return;
      }

      setSaveStatus("success");
      router.refresh();
    } catch {
      setSaveStatus("error");
    }
  }

  // Device frame label for canvas variant.
  const deviceFrameLabel = (() => {
    const parts: string[] = [breakpointT[activeBreakpoint], `${cols} ${canvasPreviewT.columnsLabel}`];
    if (maxWidthPx !== null) parts.push(`${maxWidthPx}px`);
    return parts.join(" · ");
  })();

  // Sections list, shared between zoomed and unzoomed render.
  const sectionsList = !hasSections ? (
    <div className="rounded-md border border-dashed border-zinc-300 bg-white py-8 text-center text-sm text-zinc-500">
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
        />
      ))}
    </div>
  );

  return (
    <section
      dir="rtl"
      className={
        variant === "canvas"
          ? "h-full min-h-0 overflow-auto bg-zinc-100 p-4"
          : "space-y-4 rounded-lg border border-sky-200 bg-sky-50 p-5"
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

          {!hideSaveControls ? (
            <div className="flex shrink-0 flex-col items-end gap-2">
              <button
                type="button"
                onClick={handleSave}
                disabled={saveStatus === "saving"}
                className="rounded-md border border-sky-700 bg-sky-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-sky-600 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:bg-zinc-300"
              >
                {saveStatus === "saving" ? t.saving : t.saveDraft}
              </button>
              {saveStatus === "success" ? (
                <p className="text-sm font-medium text-emerald-700">
                  {t.saved}
                </p>
              ) : null}
              {saveStatus === "error" ? (
                <p className="text-sm font-medium text-red-700">
                  {t.saveFailed}
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {variant === "canvas" ? (
        <>
          {/* Device frame label */}
          <div className="mb-3 flex items-center gap-1.5 text-xs" dir="rtl">
            <span className="font-semibold text-zinc-800">{deviceFrameLabel}</span>
            {zoom < 100 ? (
              <>
                <span className="text-zinc-300">·</span>
                <span className="text-zinc-500">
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

          {/* Canvas content — scaled when zoom < 100 */}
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
            {sectionsList}
          </div>
        </>
      ) : (
        sectionsList
      )}
    </section>
  );
}
