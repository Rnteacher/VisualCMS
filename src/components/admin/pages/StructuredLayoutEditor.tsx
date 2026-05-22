"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type {
  GridPageLayout,
  GridSectionSettings,
  WidgetPlacement,
  WidgetType,
} from "@/lib/grid-cms/schema";
import {
  addSection,
  addWidgetToSection,
  ensureAtLeastOneSection,
  removeSection,
  removeWidgetFromLayout,
  updateSectionSettings,
  updateWidgetPlacement,
  updateWidgetProps,
  type WidgetPartialProps,
} from "@/lib/grid-cms/editor-utils";
import { GridPageRenderer } from "@/lib/grid-cms/renderer/GridPageRenderer";
import { SectionEditorPanel } from "./SectionEditorPanel";
import { he } from "@/lib/i18n/he";

type SaveStatus = "idle" | "saving" | "success" | "error";

type Props = {
  pageId: string;
  initialLayout: GridPageLayout;
};

/**
 * Structured layout editor (MVP, no drag/drop).
 *
 * This component owns all layout state and mutation handlers. Per-section
 * rendering is delegated to SectionEditorPanel, which delegates widget rows to
 * WidgetEditorPanel.
 *
 * Not yet: drag/drop, resize, free JSON editing, autosave.
 */
export function StructuredLayoutEditor({ pageId, initialLayout }: Props) {
  const router = useRouter();
  const [layout, setLayout] = useState<GridPageLayout>(initialLayout);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [expandedWidgets, setExpandedWidgets] = useState<ReadonlySet<string>>(
    new Set(),
  );

  function handleCreateSection() {
    setLayout((prev) => ensureAtLeastOneSection(prev));
  }

  function handleAddSection() {
    setLayout((prev) => addSection(prev));
  }

  function handleRemoveSection(sectionId: string) {
    const removedSection = layout.sections.find(
      (section) => section.id === sectionId,
    );

    setLayout((prev) => removeSection(prev, sectionId));

    if (removedSection) {
      setExpandedWidgets((prev) => {
        const next = new Set(prev);
        for (const widget of removedSection.widgets) {
          next.delete(widget.id);
        }
        return next;
      });
    }
  }

  function handleSectionSettingsChange(
    sectionId: string,
    nextSettings: Partial<GridSectionSettings>,
  ) {
    setLayout((prev) => updateSectionSettings(prev, sectionId, nextSettings));
  }

  function handleAddWidget(sectionId: string, type: WidgetType) {
    setLayout((prev) => addWidgetToSection(prev, sectionId, type));
  }

  function handleRemoveWidget(widgetId: string) {
    setLayout((prev) => removeWidgetFromLayout(prev, widgetId));
    setExpandedWidgets((prev) => {
      const next = new Set(prev);
      next.delete(widgetId);
      return next;
    });
  }

  function handlePropsChange(widgetId: string, nextProps: WidgetPartialProps) {
    setLayout((prev) => updateWidgetProps(prev, widgetId, nextProps));
  }

  function handlePlacementChange(
    widgetId: string,
    nextPlacement: Partial<Omit<WidgetPlacement, "widgetId">>,
  ) {
    setLayout((prev) =>
      updateWidgetPlacement({
        layout: prev,
        widgetId,
        breakpoint: "desktop",
        nextPlacement,
      }),
    );
  }

  function toggleExpanded(widgetId: string) {
    setExpandedWidgets((prev) => {
      const next = new Set(prev);
      if (next.has(widgetId)) {
        next.delete(widgetId);
      } else {
        next.add(widgetId);
      }
      return next;
    });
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

  const hasSections = layout.sections.length > 0;
  const t = he.admin.pages.detail.structuredEditor;

  return (
    <div
      dir="rtl"
      className="space-y-5 rounded-lg border border-indigo-200 bg-indigo-50 p-5"
    >
      <div className="flex flex-col gap-1 md:flex-row md:items-start md:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-zinc-950">{t.title}</h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-zinc-600">
            {t.earlyNote}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-2">
          <button
            type="button"
            onClick={handleSave}
            disabled={saveStatus === "saving"}
            className="rounded-md border border-emerald-700 bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-600 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:bg-zinc-300"
          >
            {saveStatus === "saving" ? t.saving : t.saveDraft}
          </button>
          {saveStatus === "success" ? (
            <p className="text-sm font-medium text-emerald-700">{t.saved}</p>
          ) : null}
          {saveStatus === "error" ? (
            <p className="text-sm font-medium text-red-700">{t.saveFailed}</p>
          ) : null}
        </div>
      </div>

      {!hasSections ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-zinc-300 bg-white py-8 text-center">
          <p className="text-sm text-zinc-500">{t.noSections}</p>
          <button
            type="button"
            onClick={handleCreateSection}
            className="rounded-md border border-zinc-900 bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
          >
            {t.createSectionButton}
          </button>
        </div>
      ) : null}

      {hasSections ? (
        <div className="space-y-4">
          <div className="flex justify-start">
            <button
              type="button"
              onClick={handleAddSection}
              className="rounded-md border border-zinc-900 bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700"
            >
              {t.addSection}
            </button>
          </div>

          {layout.sections.map((section, index) => (
            <SectionEditorPanel
              key={section.id}
              section={section}
              sectionIndex={index}
              canRemoveSection={layout.sections.length > 1}
              expandedWidgets={expandedWidgets}
              onAddWidget={handleAddWidget}
              onRemoveWidget={handleRemoveWidget}
              onToggleWidget={toggleExpanded}
              onWidgetPropsChange={handlePropsChange}
              onWidgetPlacementChange={handlePlacementChange}
              onRemoveSection={handleRemoveSection}
              onSectionSettingsChange={handleSectionSettingsChange}
            />
          ))}
        </div>
      ) : null}

      {hasSections ? (
        <div>
          <h3 className="mb-2 text-sm font-semibold text-zinc-700">
            {t.livePreview}
          </h3>
          <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white">
            <GridPageRenderer layout={layout} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
