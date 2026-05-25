"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { WidgetPropsEditor } from "@/components/admin/pages/WidgetPropsEditor";
import {
  addSection,
  addWidgetToTargetSection,
  copyBreakpointLayout,
  duplicateWidgetInLayout,
  findWidgetById,
  removeSection,
  removeWidgetFromLayout,
  updateSectionSettings,
  updateWidgetProps,
  type WidgetPartialProps,
} from "@/lib/grid-cms/editor-utils";
import type {
  BreakpointName,
  GridPageLayout,
  GridSectionSettings,
  WidgetType,
} from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";
import { GridVisualEditor } from "./GridVisualEditor";

type SaveStatus = "idle" | "saving" | "success" | "error";

type Props = {
  pageId: string;
  initialLayout: GridPageLayout;
  title: string;
  slug: string;
  status: "draft" | "published" | "archived";
};

const widgetTypes: WidgetType[] = ["hero", "richText", "image", "cta"];
const maxWidthValues: GridSectionSettings["maxWidth"][] = [
  "narrow",
  "normal",
  "wide",
  "full",
];
const backgroundValues: GridSectionSettings["background"][] = [
  "default",
  "muted",
  "dark",
  "brand",
];
const paddingYValues: GridSectionSettings["paddingY"][] = [
  "none",
  "sm",
  "md",
  "lg",
  "xl",
];

const statusClasses = {
  published: "border-emerald-200 bg-emerald-50 text-emerald-700",
  draft: "border-amber-200 bg-amber-50 text-amber-700",
  archived: "border-zinc-200 bg-zinc-100 text-zinc-600",
} as const;

export function VisualPageEditorShell({
  pageId,
  initialLayout,
  title,
  slug,
  status,
}: Props) {
  const router = useRouter();
  const [layout, setLayout] = useState<GridPageLayout>(initialLayout);
  const [selectedWidgetId, setSelectedWidgetId] = useState<string | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    null,
  );
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [isDirty, setIsDirty] = useState(false);
  const [activeBreakpoint, setActiveBreakpoint] =
    useState<BreakpointName>("desktop");
  const [zoom, setZoom] = useState<100 | 75 | 50>(100);
  const t = he.admin.pages.detail.fullScreenEditor;
  const breakpointT = t.breakpointSwitcher;
  const responsiveToolsT = t.responsiveTools;
  const canvasPreviewT = t.canvasPreview;
  const visualEditorT = he.admin.pages.detail.visualEditor;
  const sectionSettingsT =
    he.admin.pages.detail.structuredEditor.sectionSettings;
  const widgetLabels = he.admin.pages.detail.structuredEditor.widgetLabels;
  const selectedWidgetMatch = selectedWidgetId
    ? findWidgetById(layout, selectedWidgetId)
    : null;
  const selectedSection = selectedSectionId
    ? layout.sections.find((section) => section.id === selectedSectionId) ??
      null
    : null;
  const selectedSectionIndex = selectedSectionId
    ? layout.sections.findIndex((section) => section.id === selectedSectionId)
    : -1;

  useEffect(() => {
    setLayout(initialLayout);
    setSelectedWidgetId(null);
    setSelectedSectionId(null);
    setSaveStatus("idle");
    setIsDirty(false);
  }, [initialLayout]);

  useEffect(() => {
    if (!isDirty) return;

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  function markDirty() {
    setIsDirty(true);
    setSaveStatus("idle");
  }

  function handleLayoutChange(nextLayout: GridPageLayout) {
    setLayout(nextLayout);
    markDirty();
  }

  function handleSelectWidget(widgetId: string) {
    const match = findWidgetById(layout, widgetId);
    setSelectedWidgetId(widgetId);
    setSelectedSectionId(match?.sectionId ?? null);
  }

  function handleSelectSection(sectionId: string) {
    setSelectedSectionId(sectionId);
    setSelectedWidgetId(null);
  }

  function handleAddWidget(widgetType: WidgetType) {
    const result = addWidgetToTargetSection(
      layout,
      selectedSectionId,
      widgetType,
    );

    setLayout(result.layout);
    setSelectedSectionId(result.sectionId);
    setSelectedWidgetId(result.widgetId);
    markDirty();
  }

  function handleAddSection() {
    const nextLayout = addSection(layout);
    const newSection = nextLayout.sections[nextLayout.sections.length - 1];

    setLayout(nextLayout);
    setSelectedSectionId(newSection?.id ?? null);
    setSelectedWidgetId(null);
    markDirty();
  }

  function handleSectionSettingsChange(
    nextSettings: Partial<GridSectionSettings>,
  ) {
    if (!selectedSectionId) return;

    setLayout((current) =>
      updateSectionSettings(current, selectedSectionId, nextSettings),
    );
    markDirty();
  }

  function handleRemoveSelectedSection() {
    if (!selectedSectionId || layout.sections.length <= 1) return;
    if (!window.confirm(t.removeSectionConfirmation)) return;

    const remainingSections = layout.sections.filter(
      (section) => section.id !== selectedSectionId,
    );
    const nextLayout = removeSection(layout, selectedSectionId);

    setLayout(nextLayout);
    setSelectedSectionId(remainingSections[0]?.id ?? null);
    setSelectedWidgetId(null);
    markDirty();
  }

  function handleCopyBreakpointLayout(from: BreakpointName, to: BreakpointName) {
    if (!window.confirm(responsiveToolsT.copyConfirm)) return;

    const nextLayout = copyBreakpointLayout({ layout, from, to });
    setLayout(nextLayout);
    setActiveBreakpoint(to);
    markDirty();
  }

  function handleWidgetPropsChange(nextProps: WidgetPartialProps) {
    if (!selectedWidgetId) return;

    setLayout((current) =>
      updateWidgetProps(current, selectedWidgetId, nextProps),
    );
    markDirty();
  }

  function handleDuplicateSelectedWidget() {
    if (!selectedWidgetId) return;

    const result = duplicateWidgetInLayout(layout, selectedWidgetId);
    if (!result) return;

    setLayout(result.layout);
    setSelectedSectionId(result.sectionId);
    setSelectedWidgetId(result.widgetId);
    markDirty();
  }

  function handleDeleteSelectedWidget() {
    if (!selectedWidgetId) return;
    const match = findWidgetById(layout, selectedWidgetId);
    if (!match) {
      setSelectedWidgetId(null);
      return;
    }
    if (!window.confirm(t.deleteWidgetConfirmation)) return;

    setLayout(removeWidgetFromLayout(layout, selectedWidgetId));
    setSelectedSectionId(match.sectionId);
    setSelectedWidgetId(null);
    markDirty();
  }

  function handleBackToSettings() {
    if (!isDirty || window.confirm(t.leaveWithoutSavingConfirmation)) {
      router.push(`/admin/pages/${pageId}`);
    }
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
      setIsDirty(false);
      router.refresh();
    } catch {
      setSaveStatus("error");
    }
  }

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex min-h-screen flex-col bg-zinc-100 text-zinc-950"
    >
      <header className="flex min-h-16 items-center justify-between gap-4 border-b border-zinc-200 bg-white px-4 shadow-sm">
        <div className="flex min-w-0 items-center gap-4">
          <button
            type="button"
            onClick={handleBackToSettings}
            className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            {t.backToSettings}
          </button>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-zinc-500">{t.title}</p>
            <div className="flex min-w-0 items-center gap-3">
              <h1 className="truncate text-base font-semibold text-zinc-950">
                {title}
              </h1>
              <span
                className={`inline-flex shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium ${statusClasses[status]}`}
              >
                {he.admin.pages.statusLabels[status]}
              </span>
            </div>
            <p dir="ltr" className="truncate text-xs text-zinc-500">
              /{slug}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-center gap-1">
          <div className="flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-100 p-1">
            {(["desktop", "tablet", "mobile"] as const).map((bp) => (
              <button
                key={bp}
                type="button"
                onClick={() => setActiveBreakpoint(bp)}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  activeBreakpoint === bp
                    ? "bg-white text-zinc-950 shadow-sm"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                {breakpointT[bp]}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <p className="text-xs text-zinc-500">{breakpointT.note}</p>
            <span className="text-xs text-zinc-300">·</span>
            <span className="text-xs text-zinc-500">{canvasPreviewT.zoom}:</span>
            {([100, 75, 50] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setZoom(level)}
                className={`rounded px-1.5 py-0.5 text-xs font-medium transition-colors ${
                  zoom === level
                    ? "bg-zinc-800 text-white"
                    : "text-zinc-500 hover:text-zinc-800"
                }`}
              >
                {level === 100
                  ? canvasPreviewT.zoom100
                  : level === 75
                    ? canvasPreviewT.zoom75
                    : canvasPreviewT.zoom50}
              </button>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {saveStatus === "saving" ? (
            <p className="text-sm font-medium text-sky-700">{t.saving}</p>
          ) : null}
          {saveStatus === "success" && !isDirty ? (
            <p className="text-sm font-medium text-emerald-700">{t.saved}</p>
          ) : null}
          {saveStatus === "error" ? (
            <p className="text-sm font-medium text-red-700">
              {isDirty ? t.saveFailedWhileDirty : t.saveFailed}
            </p>
          ) : null}
          {saveStatus !== "saving" && saveStatus !== "error" && isDirty ? (
            <div className="text-sm">
              <p className="font-medium text-amber-700">{t.unsavedChanges}</p>
              <p className="text-xs text-zinc-500">{t.saveBeforeLeavingNote}</p>
            </div>
          ) : null}
          {saveStatus === "idle" && !isDirty ? (
            <p className="text-sm font-medium text-emerald-700">
              {t.allChangesSaved}
            </p>
          ) : null}
          <button
            type="button"
            onClick={handleSave}
            disabled={saveStatus === "saving"}
            className="rounded-md border border-sky-700 bg-sky-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-sky-600 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:bg-zinc-300"
          >
            {saveStatus === "saving" ? t.saving : t.saveDraft}
          </button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[260px_minmax(0,1fr)_300px]">
        <aside className="min-h-0 overflow-auto border-l border-zinc-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-zinc-950">
            {t.widgetLibrary}
          </h2>
          <button
            type="button"
            onClick={handleAddSection}
            className="mt-3 w-full rounded-md border border-emerald-700 bg-emerald-700 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-600"
          >
            {t.addSection}
          </button>
          <p className="mt-2 text-sm leading-6 text-zinc-600">
            {t.widgetLibraryNote}
          </p>
          <p className="mt-2 text-sm leading-6 text-zinc-600">
            {t.insertIntoSelectedSection}
          </p>
          <p className="mt-2 rounded-md border border-sky-100 bg-sky-50 px-3 py-2 text-sm font-medium text-sky-800">
            {selectedSectionIndex >= 0
              ? `${t.selectedSection}: ${visualEditorT.sectionLabel} ${
                  selectedSectionIndex + 1
                }`
              : t.noSectionSelected}
          </p>
          <div className="mt-4 grid gap-2">
            {widgetTypes.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => handleAddWidget(type)}
                className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-right text-sm font-medium text-zinc-800 transition-colors hover:border-sky-300 hover:bg-sky-50"
              >
                <span className="block">{widgetLabels[type]}</span>
                <span className="mt-1 block text-xs font-normal text-zinc-500">
                  {t.addWidget}
                </span>
              </button>
            ))}
          </div>

          <div className="mt-6 border-t border-zinc-200 pt-4">
            <h2 className="text-sm font-semibold text-zinc-950">
              {responsiveToolsT.title}
            </h2>
            <p className="mt-1 text-xs leading-5 text-zinc-500">
              {responsiveToolsT.overwriteNote}
            </p>
            <div className="mt-3 grid gap-2">
              <button
                type="button"
                onClick={() => handleCopyBreakpointLayout("desktop", "tablet")}
                className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-right text-sm font-medium text-zinc-800 transition-colors hover:border-sky-300 hover:bg-sky-50"
              >
                {responsiveToolsT.copyDesktopToTablet}
              </button>
              <button
                type="button"
                onClick={() => handleCopyBreakpointLayout("desktop", "mobile")}
                className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-right text-sm font-medium text-zinc-800 transition-colors hover:border-sky-300 hover:bg-sky-50"
              >
                {responsiveToolsT.copyDesktopToMobile}
              </button>
              <button
                type="button"
                onClick={() => handleCopyBreakpointLayout("tablet", "mobile")}
                className="rounded-md border border-zinc-200 bg-white px-3 py-2 text-right text-sm font-medium text-zinc-800 transition-colors hover:border-sky-300 hover:bg-sky-50"
              >
                {responsiveToolsT.copyTabletToMobile}
              </button>
            </div>
          </div>
        </aside>

        <main className="min-h-0 overflow-hidden">
          <GridVisualEditor
            pageId={pageId}
            initialLayout={initialLayout}
            layout={layout}
            onLayoutChange={handleLayoutChange}
            selectedWidgetId={selectedWidgetId}
            onSelectWidget={handleSelectWidget}
            selectedSectionId={selectedSectionId}
            onSelectSection={handleSelectSection}
            activeBreakpoint={activeBreakpoint}
            zoom={zoom}
            variant="canvas"
            hideSaveControls
          />
        </main>

        <aside className="min-h-0 overflow-auto border-r border-zinc-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-zinc-950">
            {t.inspector}
          </h2>
          {selectedWidgetMatch ? (
            <div className="mt-4 space-y-4">
              <div>
                <p className="text-xs font-semibold text-zinc-500">
                  {t.selectedWidget}
                </p>
                <h3 className="mt-1 text-base font-semibold text-zinc-950">
                  {widgetLabels[selectedWidgetMatch.widget.type]}
                </h3>
              </div>
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                <div className="mb-4 rounded-md border border-zinc-200 bg-white p-3">
                  <h4 className="mb-3 text-sm font-semibold text-zinc-900">
                    {t.widgetActions}
                  </h4>
                  <div className="grid gap-2">
                    <button
                      type="button"
                      onClick={handleDuplicateSelectedWidget}
                      className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm font-medium text-zinc-800 transition-colors hover:border-sky-300 hover:bg-sky-50"
                    >
                      {t.duplicateWidget}
                    </button>
                    <button
                      type="button"
                      onClick={handleDeleteSelectedWidget}
                      className="rounded-md border border-red-700 bg-red-700 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-red-600"
                    >
                      {t.deleteWidget}
                    </button>
                  </div>
                </div>
                <h4 className="mb-3 text-sm font-semibold text-zinc-900">
                  {t.widgetSettingsTitle}
                </h4>
                <WidgetPropsEditor
                  key={selectedWidgetMatch.widget.id}
                  widget={selectedWidgetMatch.widget}
                  onChange={handleWidgetPropsChange}
                />
              </div>
            </div>
          ) : selectedSection ? (
            <div className="mt-4 space-y-4">
              <div>
                <p className="text-xs font-semibold text-zinc-500">
                  {t.selectedSection}
                </p>
                <h3 className="mt-1 text-base font-semibold text-zinc-950">
                  {visualEditorT.sectionLabel} {selectedSectionIndex + 1}
                </h3>
              </div>

              <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                <h4 className="mb-3 text-sm font-semibold text-zinc-900">
                  {t.sectionSettings}
                </h4>
                <div className="grid gap-3">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-zinc-500">
                      {sectionSettingsT.maxWidth}
                    </span>
                    <select
                      value={selectedSection.settings.maxWidth}
                      onChange={(event) =>
                        handleSectionSettingsChange({
                          maxWidth: event.target
                            .value as GridSectionSettings["maxWidth"],
                        })
                      }
                      className="w-full rounded border border-zinc-200 bg-white px-2.5 py-1.5 text-sm text-zinc-900 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400"
                    >
                      {maxWidthValues.map((value) => (
                        <option key={value} value={value}>
                          {sectionSettingsT.maxWidthOptions[value]}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-zinc-500">
                      {sectionSettingsT.background}
                    </span>
                    <select
                      value={selectedSection.settings.background}
                      onChange={(event) =>
                        handleSectionSettingsChange({
                          background: event.target
                            .value as GridSectionSettings["background"],
                        })
                      }
                      className="w-full rounded border border-zinc-200 bg-white px-2.5 py-1.5 text-sm text-zinc-900 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400"
                    >
                      {backgroundValues.map((value) => (
                        <option key={value} value={value}>
                          {sectionSettingsT.backgroundOptions[value]}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-semibold text-zinc-500">
                      {sectionSettingsT.paddingY}
                    </span>
                    <select
                      value={selectedSection.settings.paddingY}
                      onChange={(event) =>
                        handleSectionSettingsChange({
                          paddingY: event.target
                            .value as GridSectionSettings["paddingY"],
                        })
                      }
                      className="w-full rounded border border-zinc-200 bg-white px-2.5 py-1.5 text-sm text-zinc-900 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400"
                    >
                      {paddingYValues.map((value) => (
                        <option key={value} value={value}>
                          {sectionSettingsT.paddingYOptions[value]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>

              <div className="rounded-lg border border-red-100 bg-red-50 p-3">
                <button
                  type="button"
                  onClick={handleRemoveSelectedSection}
                  disabled={layout.sections.length <= 1}
                  className="w-full rounded-md border border-red-700 bg-red-700 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-red-600 disabled:cursor-not-allowed disabled:border-zinc-300 disabled:bg-zinc-300"
                >
                  {t.removeSection}
                </button>
                {layout.sections.length <= 1 ? (
                  <p className="mt-2 text-sm leading-6 text-zinc-600">
                    {t.cannotRemoveLastSection}
                  </p>
                ) : null}
              </div>
            </div>
          ) : (
            <div className="mt-4 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-4 text-sm leading-6 text-zinc-600">
              <p className="font-medium text-zinc-700">{t.noWidgetSelected}</p>
              <p className="mt-2">{t.clickWidgetToEdit}</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
