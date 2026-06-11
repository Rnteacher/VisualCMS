"use client";

/**
 * TabsNestedEditing — focused nested-panel CANVAS for Container Widgets
 * (tabs + accordion). X7L-B introduced this; X7L-E removed the bespoke nested
 * palette/inspector so the editor now reuses the SINGLE shell panels:
 *
 *   - widget palette  → `EditorLeftSidebar` (restricted nested capabilities)
 *   - properties      → `EditorRightInspector` (nested widget callbacks)
 *
 * This file therefore exports ONLY the central canvas: a breadcrumb + panel
 * switcher + the shared `GridVisualSectionEditor` bound to the active panel's
 * single section + a "back to page" exit. It does NOT render its own sidebar
 * or inspector shell.
 *
 * Only ONE active RGL canvas is ever mounted: the host canvas is swapped out for
 * this nested canvas, so there is no active-RGL-inside-active-RGL.
 */

import type {
  BreakpointName,
  ContainerPanel,
  GridSection,
  WidgetType,
} from "@/lib/grid-cms/schema";
import type { MediaAssetMap } from "@/lib/media/media-assets";
import { he } from "@/lib/i18n/he";
import { GridVisualSectionEditor } from "./GridVisualSectionEditor";

// Container-generic nested-editing strings (shared by Tabs and Accordion). The
// breadcrumb's middle label is passed per container type via `breadcrumbLabel`.
const containerT =
  he.admin.pages.detail.structuredEditor.widgetEditor.containerNested;

// ---------------------------------------------------------------------------
// Central nested canvas — breadcrumb + panel switcher + section editor
// ---------------------------------------------------------------------------

export function TabsNestedCanvas({
  unitLabel,
  breadcrumbLabel,
  panels,
  editingPanelId,
  panelTitle,
  section,
  activeBreakpoint,
  selectedWidgetId,
  onSelectWidget,
  onSectionChange,
  onAddWidget,
  onSelectPanel,
  onExit,
  mediaAssets,
}: {
  unitLabel: string;
  /** Middle breadcrumb crumb — "Tabs" or "Accordion" per container type. */
  breadcrumbLabel: string;
  panels: ContainerPanel[];
  editingPanelId: string;
  panelTitle: string;
  section: GridSection;
  activeBreakpoint: BreakpointName;
  selectedWidgetId: string | null;
  onSelectWidget: (widgetId: string) => void;
  onSectionChange: (nextSection: GridSection) => void;
  onAddWidget: (type: WidgetType) => void;
  onSelectPanel: (panelId: string) => void;
  onExit: () => void;
  mediaAssets?: MediaAssetMap;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Breadcrumb + exit — context inside the single editor shell, not a
          separate editor. */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-gray-200 bg-white px-4 py-2">
        <div className="flex items-center gap-1.5 text-xs text-slate-600">
          <span>{unitLabel}</span>
          <span className="text-slate-300">›</span>
          <span className="font-semibold text-indigo-600">
            {breadcrumbLabel}
          </span>
          <span className="text-slate-300">›</span>
          <span className="font-semibold text-slate-800">{panelTitle}</span>
        </div>
        <button
          type="button"
          onClick={onExit}
          className="rounded border border-indigo-300 bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-500"
        >
          {containerT.backToPage}
        </button>
      </div>

      {/* Panel switcher */}
      <div className="flex shrink-0 flex-wrap gap-1 border-b border-gray-100 bg-gray-50 px-4 py-1.5">
        {panels.map((panel) => (
          <button
            key={panel.id}
            type="button"
            onClick={() => onSelectPanel(panel.id)}
            className={`rounded px-3 py-1 text-xs font-medium ${
              panel.id === editingPanelId
                ? "border border-zinc-200 bg-white text-indigo-600"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            {panel.title}
          </button>
        ))}
      </div>

      {/* Nested section editor (single active RGL canvas) */}
      <div
        className="min-h-0 flex-1 overflow-auto p-6"
        style={{
          backgroundColor: "#e9eaee",
          backgroundImage:
            "radial-gradient(circle, rgba(0,0,0,0.06) 1px, transparent 1px)",
          backgroundSize: "28px 28px",
        }}
      >
        <GridVisualSectionEditor
          key={section.id}
          section={section}
          sectionIndex={0}
          activeBreakpoint={activeBreakpoint}
          selectedWidgetId={selectedWidgetId}
          onSelectWidget={onSelectWidget}
          selectedSectionId={section.id}
          onSelectSection={() => {}}
          onSectionChange={onSectionChange}
          onAddWidget={onAddWidget}
          mediaAssets={mediaAssets}
        />
      </div>
    </div>
  );
}
