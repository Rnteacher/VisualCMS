"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { MediaAssetMap } from "@/lib/media/media-assets";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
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
import { widgetRegistry } from "@/lib/grid-cms/widgets";
import type {
  BreakpointName,
  GridPageLayout,
  GridSection,
  GridSectionSettings,
  WidgetType,
} from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";
import { GridVisualEditor } from "@/components/admin/pages/visual-editor/GridVisualEditor";
import { WidgetPropsEditor } from "@/components/admin/pages/WidgetPropsEditor";

const DND_WIDGET_TYPE_KEY = "application/x-widget-type";

type SaveStatus = "idle" | "saving" | "success" | "error";

type Props = {
  componentId: string;
  name: string;
  status: string;
  category: string;
  version: number;
  initialLayout: GridPageLayout;
  mediaAssets?: MediaAssetMap;
  reusableComponents?: ReusableComponentMap;
};

const sectionSettingsT = he.admin.pages.detail.structuredEditor.sectionSettings;
const widgetLabels = he.admin.pages.detail.structuredEditor.widgetLabels;
const breakpointT =
  he.admin.pages.detail.fullScreenEditor.breakpointSwitcher;
const componentT = he.admin.components.editor;

const MAX_WIDTH_OPTIONS: GridSectionSettings["maxWidth"][] = [
  "narrow",
  "normal",
  "wide",
  "full",
];
const BACKGROUND_OPTIONS: GridSectionSettings["background"][] = [
  "default",
  "muted",
  "dark",
  "brand",
];
const PADDING_Y_OPTIONS: GridSectionSettings["paddingY"][] = [
  "none",
  "sm",
  "md",
  "lg",
  "xl",
];

const inputClass =
  "w-full rounded-md border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-[12.5px] text-slate-900 outline-none transition-colors focus:border-indigo-400 focus:bg-white focus:ring-1 focus:ring-indigo-400";

export function ComponentEditorShell({
  componentId,
  name,
  status,
  category,
  version: initialVersion,
  initialLayout,
  mediaAssets,
  reusableComponents,
}: Props) {
  const router = useRouter();
  const [layout, setLayout] = useState<GridPageLayout>(initialLayout);
  const [selectedWidgetId, setSelectedWidgetId] = useState<string | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    initialLayout.sections[0]?.id ?? null,
  );
  const [activeBreakpoint, setActiveBreakpoint] =
    useState<BreakpointName>("desktop");
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [isDirty, setIsDirty] = useState(false);
  const [version, setVersion] = useState(initialVersion);

  const widgetTypes = useMemo(
    () => Object.keys(widgetRegistry) as WidgetType[],
    [],
  );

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

  function handleAddWidget(widgetType: WidgetType, sectionId: string) {
    const result = addWidgetToTargetSection(layout, sectionId, widgetType);
    setLayout(result.layout);
    setSelectedSectionId(result.sectionId);
    setSelectedWidgetId(result.widgetId);
    markDirty();
  }

  function handleAddSection() {
    const nextLayout = addSection(layout);
    const section = nextLayout.sections[nextLayout.sections.length - 1];
    setLayout(nextLayout);
    setSelectedSectionId(section?.id ?? null);
    setSelectedWidgetId(null);
    markDirty();
  }

  function handleRemoveSection() {
    if (!selectedSectionId || layout.sections.length <= 1) return;
    if (!window.confirm(componentT.removeSectionConfirmation)) return;
    const nextLayout = removeSection(layout, selectedSectionId);
    setLayout(nextLayout);
    setSelectedSectionId(nextLayout.sections[0]?.id ?? null);
    setSelectedWidgetId(null);
    markDirty();
  }

  function handleWidgetPropsChange(nextProps: WidgetPartialProps) {
    if (!selectedWidgetId) return;
    setLayout((current) => updateWidgetProps(current, selectedWidgetId, nextProps));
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

  function handleDuplicateWidget() {
    if (!selectedWidgetId) return;
    const result = duplicateWidgetInLayout(layout, selectedWidgetId);
    if (!result) return;
    setLayout(result.layout);
    setSelectedSectionId(result.sectionId);
    setSelectedWidgetId(result.widgetId);
    markDirty();
  }

  function handleDeleteWidget() {
    if (!selectedWidgetId) return;
    const match = findWidgetById(layout, selectedWidgetId);
    if (!match) return;
    if (!window.confirm(componentT.deleteWidgetConfirmation)) return;
    setLayout(removeWidgetFromLayout(layout, selectedWidgetId));
    setSelectedSectionId(match.sectionId);
    setSelectedWidgetId(null);
    markDirty();
  }

  function handleCopyBreakpoint(from: BreakpointName, to: BreakpointName) {
    setLayout(copyBreakpointLayout({ layout, from, to }));
    setActiveBreakpoint(to);
    markDirty();
  }

  async function handleSave() {
    setSaveStatus("saving");
    try {
      const response = await fetch(`/admin/components/${componentId}/layout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ layout: layout.sections }),
      });
      const result = (await response.json()) as {
        ok?: boolean;
        component?: { version?: number };
      };
      if (!response.ok || !result.ok) {
        setSaveStatus("error");
        return;
      }
      setVersion(result.component?.version ?? version);
      setSaveStatus("success");
      setIsDirty(false);
      router.refresh();
    } catch {
      setSaveStatus("error");
    }
  }

  function handleBack() {
    if (isDirty && !window.confirm(componentT.leaveWithoutSaving)) return;
    router.push("/admin");
  }

  const saveLabel =
    saveStatus === "saving"
      ? componentT.saving
      : saveStatus === "success"
        ? componentT.saved
        : saveStatus === "error"
          ? componentT.saveFailed
          : componentT.save;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex min-h-screen flex-col bg-gray-100 text-slate-900"
    >
      <header className="flex min-h-[56px] shrink-0 items-center justify-between border-b border-gray-200 bg-white px-4">
        <div className="min-w-0">
          <button
            type="button"
            onClick={handleBack}
            className="text-xs font-semibold text-slate-500 hover:text-slate-900"
          >
            {componentT.backToAdmin}
          </button>
          <h1 className="truncate text-sm font-bold text-slate-950">
            {componentT.title}: {name}
          </h1>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
            <span>
              {componentT.statusLabel}: {status}
            </span>
            <span>
              {componentT.categoryLabel}: {category}
            </span>
            <span>
              {componentT.versionLabel}: {version}
            </span>
            <span className={isDirty ? "text-amber-600" : "text-emerald-600"}>
              {isDirty ? componentT.dirty : componentT.clean}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {(["desktop", "tablet", "mobile"] as const).map((breakpoint) => (
            <button
              key={breakpoint}
              type="button"
              onClick={() => setActiveBreakpoint(breakpoint)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${
                activeBreakpoint === breakpoint
                  ? "bg-indigo-600 text-white"
                  : "bg-gray-100 text-slate-600 hover:bg-gray-200"
              }`}
            >
              {breakpointT[breakpoint]}
            </button>
          ))}
          <button
            type="button"
            onClick={handleSave}
            disabled={saveStatus === "saving"}
            className="rounded-md bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saveLabel}
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="flex w-[272px] shrink-0 flex-col gap-4 overflow-auto border-e border-gray-200 bg-white p-4">
          <div>
            <p className="mb-2 text-xs font-bold text-slate-700">
              {componentT.paletteTitle}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {widgetTypes.map((type) => (
                <div
                  key={type}
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData(DND_WIDGET_TYPE_KEY, type);
                    event.dataTransfer.effectAllowed = "copy";
                  }}
                  className="cursor-grab rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-2 text-center text-[11.5px] font-semibold text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50 active:cursor-grabbing"
                >
                  {widgetLabels[type]}
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleAddSection}
            className="rounded-md bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500"
          >
            {componentT.addSection}
          </button>

          <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs text-slate-600">
            <p className="font-semibold">{componentT.selectedSection}</p>
            <p className="mt-1">
              {selectedSectionIndex >= 0 ? selectedSectionIndex + 1 : "-"} /{" "}
              {layout.sections.length}
            </p>
          </div>

          <div className="space-y-2 rounded-lg border border-gray-200 bg-gray-50 p-3">
            <button
              type="button"
              onClick={() => handleCopyBreakpoint("desktop", "tablet")}
              className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-gray-100"
            >
              {breakpointT.desktop} {"->"} {breakpointT.tablet}
            </button>
            <button
              type="button"
              onClick={() => handleCopyBreakpoint("tablet", "mobile")}
              className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-600 hover:bg-gray-100"
            >
              {breakpointT.tablet} {"->"} {breakpointT.mobile}
            </button>
          </div>
        </aside>

        <main className="min-h-0 flex-1 overflow-hidden">
          <GridVisualEditor
            initialLayout={initialLayout}
            layout={layout}
            onLayoutChange={handleLayoutChange}
            selectedWidgetId={selectedWidgetId}
            onSelectWidget={handleSelectWidget}
            selectedSectionId={selectedSectionId}
            onSelectSection={handleSelectSection}
            activeBreakpoint={activeBreakpoint}
            zoom={100}
            variant="canvas"
            onAddWidget={handleAddWidget}
            mediaAssets={mediaAssets}
            reusableComponents={reusableComponents}
          />
        </main>

        <aside className="flex w-[300px] shrink-0 flex-col overflow-hidden border-s border-gray-200 bg-white">
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
            <p className="text-[13px] font-bold text-slate-900">
              {componentT.inspector}
            </p>
            {selectedWidgetMatch ? (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={handleDuplicateWidget}
                  className="rounded px-2 py-1 text-xs font-semibold text-slate-500 hover:bg-gray-100"
                >
                  {componentT.duplicateWidget}
                </button>
                <button
                  type="button"
                  onClick={handleDeleteWidget}
                  className="rounded px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50"
                >
                  {componentT.deleteWidget}
                </button>
              </div>
            ) : null}
          </div>

          <div className="flex-1 overflow-auto px-4 py-3">
            {selectedWidgetMatch ? (
              <WidgetPropsEditor
                key={selectedWidgetMatch.widget.id}
                widget={selectedWidgetMatch.widget}
                onChange={handleWidgetPropsChange}
                reusableComponents={reusableComponents}
              />
            ) : selectedSection ? (
              <SectionSettingsInspector
                section={selectedSection}
                sectionCount={layout.sections.length}
                onChange={handleSectionSettingsChange}
                onRemove={handleRemoveSection}
              />
            ) : (
              <p className="py-10 text-center text-xs text-slate-400">
                {componentT.noSelection}
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function SectionSettingsInspector({
  section,
  sectionCount,
  onChange,
  onRemove,
}: {
  section: GridSection;
  sectionCount: number;
  onChange: (settings: Partial<GridSectionSettings>) => void;
  onRemove: () => void;
}) {
  return (
    <div className="space-y-3">
      <label className="flex flex-col gap-1">
        <span className="text-[11.5px] font-medium text-slate-500">
          {sectionSettingsT.maxWidth}
        </span>
        <select
          value={section.settings.maxWidth}
          onChange={(event) =>
            onChange({
              maxWidth: event.target.value as GridSectionSettings["maxWidth"],
            })
          }
          className={inputClass}
        >
          {MAX_WIDTH_OPTIONS.map((value) => (
            <option key={value} value={value}>
              {sectionSettingsT.maxWidthOptions[value]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-[11.5px] font-medium text-slate-500">
          {sectionSettingsT.background}
        </span>
        <select
          value={section.settings.background}
          onChange={(event) =>
            onChange({
              background:
                event.target.value as GridSectionSettings["background"],
            })
          }
          className={inputClass}
        >
          {BACKGROUND_OPTIONS.map((value) => (
            <option key={value} value={value}>
              {sectionSettingsT.backgroundOptions[value]}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1">
        <span className="text-[11.5px] font-medium text-slate-500">
          {sectionSettingsT.paddingY}
        </span>
        <select
          value={section.settings.paddingY}
          onChange={(event) =>
            onChange({
              paddingY: event.target.value as GridSectionSettings["paddingY"],
            })
          }
          className={inputClass}
        >
          {PADDING_Y_OPTIONS.map((value) => (
            <option key={value} value={value}>
              {sectionSettingsT.paddingYOptions[value]}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        onClick={onRemove}
        disabled={sectionCount <= 1}
        className="w-full rounded-md border border-red-300 bg-white px-3 py-2 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {componentT.removeSection}
      </button>
      {sectionCount <= 1 ? (
        <p className="text-[11px] leading-5 text-slate-500">
          {componentT.cannotRemoveLastSection}
        </p>
      ) : null}
    </div>
  );
}
