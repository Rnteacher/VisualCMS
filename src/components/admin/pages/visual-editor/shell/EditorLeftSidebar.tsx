"use client";

/**
 * EditorLeftSidebar — Phase 7B
 *
 * Visually-right panel (RTL) matching the Claude Design widget library panel.
 * Includes:
 *   - Search field (local filter, no server calls)
 *   - 2-column widget tile grid with icons
 *   - Layer navigator (collapsible)
 *   - Responsive tools (collapsible)
 *
 * All display strings come from he.ts — no Hebrew is hard-coded here.
 * owns: search query string (local UI state).
 */

import { useState } from "react";
import type { ReactNode } from "react";
import type {
  BreakpointName,
  GridSection,
  WidgetType,
} from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";
import { EditorNavigatorPanel } from "../EditorNavigatorPanel";
import { InsertSectionPatternPanel } from "../section-patterns/InsertSectionPatternPanel";
import { InsertLinkedComponentPanel } from "../linked-components/InsertLinkedComponentPanel";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const t = he.admin.pages.detail.fullScreenEditor;
const responsiveToolsT = t.responsiveTools;
const visualEditorT = he.admin.pages.detail.visualEditor;
const widgetLabels = he.admin.pages.detail.structuredEditor.widgetLabels;

/** Widget type entries with inline SVG icons and Hebrew names. */
const WIDGET_ENTRIES: { type: WidgetType; icon: ReactNode; label: string }[] = [
  {
    type: "hero",
    label: widgetLabels.hero,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="2" y="3" width="20" height="14" rx="2" />
        <path d="M8 21h8M12 17v4" />
        <path d="M7 8h2m4 0h4M7 11h6" />
      </svg>
    ),
  },
  {
    type: "richText",
    label: widgetLabels.richText,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 6h16M4 10h16M4 14h10M4 18h6" />
      </svg>
    ),
  },
  {
    type: "heading",
    label: widgetLabels.heading,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 6v12M4 12h10M14 6v12M18 10h2v8M17 18h4" />
      </svg>
    ),
  },
  {
    type: "text",
    label: widgetLabels.text,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M5 7h14M5 11h14M5 15h10M5 19h8" />
      </svg>
    ),
  },
  {
    type: "image",
    label: widgetLabels.image,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <path d="m21 15-5-5L5 21" />
      </svg>
    ),
  },
  {
    type: "button",
    label: widgetLabels.button,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="4" y="7" width="16" height="10" rx="5" />
        <path d="M9 12h6" />
      </svg>
    ),
  },
  {
    type: "cta",
    label: widgetLabels.cta,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M3 11l19-9-9 19-2-8-8-2z" />
      </svg>
    ),
  },
  {
    type: "dynamicField",
    label: widgetLabels.dynamicField,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M8 3H5a2 2 0 0 0-2 2v3" />
        <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
        <path d="M3 16v3a2 2 0 0 0 2 2h3" />
        <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
        <path d="M9 12h6M12 9v6" />
      </svg>
    ),
  },
  {
    type: "nav",
    label: widgetLabels.nav,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <line x1="3" y1="6" x2="21" y2="6" />
        <line x1="3" y1="12" x2="21" y2="12" />
        <line x1="3" y1="18" x2="15" y2="18" />
      </svg>
    ),
  },
  {
    type: "cards",
    label: widgetLabels.cards,
    icon: (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <rect x="2" y="2" width="9" height="9" rx="1.5" />
        <rect x="13" y="2" width="9" height="9" rx="1.5" />
        <rect x="2" y="13" width="9" height="9" rx="1.5" />
        <rect x="13" y="13" width="9" height="9" rx="1.5" />
      </svg>
    ),
  },
  // NOTE: `componentInstance` is intentionally NOT a palette tile (Phase X8H).
  // Authors insert reusable components by dragging real component tiles from the
  // linked-components panel below, which creates a componentInstance referencing
  // that component. A generic empty componentInstance is never draggable here.
];

/** Responsive copy button pairs: [from, to]. */
const COPY_PAIRS: [BreakpointName, BreakpointName][] = [
  ["desktop", "tablet"],
  ["desktop", "mobile"],
  ["tablet", "mobile"],
];

function copyPairLabel(from: BreakpointName, to: BreakpointName): string {
  if (from === "desktop" && to === "tablet")
    return responsiveToolsT.copyDesktopToTablet;
  if (from === "desktop" && to === "mobile")
    return responsiveToolsT.copyDesktopToMobile;
  return responsiveToolsT.copyTabletToMobile;
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

type Props = {
  sections: GridSection[];
  selectedSectionId: string | null;
  selectedSectionIndex: number;
  selectedWidgetId: string | null;
  onSelectSection: (sectionId: string) => void;
  onSelectWidget: (sectionId: string, widgetId: string) => void;
  onAddSection: () => void;
  onCopyBreakpointLayout: (from: BreakpointName, to: BreakpointName) => void;
  /** Called with cloned sections ready to insert — Phase 6AD. */
  onInsertSections: (sections: GridSection[]) => void;
  /** Called with a published reusable component id + name to insert it as a
   *  sealed componentInstance widget — Phase X5.7. */
  onInsertComponent?: (componentId: string, name: string) => void | Promise<void>;
  /** Components can opt out to prevent nested linked component authoring. */
  allowComponentInstances?: boolean;
  showLinkedComponents?: boolean;
  /** Restrict the palette to these widget types. Undefined = all. */
  allowedWidgetTypes?: WidgetType[];
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function EditorLeftSidebar({
  sections,
  selectedSectionId,
  selectedSectionIndex,
  selectedWidgetId,
  onSelectSection,
  onSelectWidget,
  onAddSection,
  onCopyBreakpointLayout,
  onInsertSections,
  onInsertComponent,
  allowComponentInstances = true,
  showLinkedComponents = true,
  allowedWidgetTypes,
}: Props) {
  const [search, setSearch] = useState("");
  const [navOpen, setNavOpen] = useState(false);
  const [responsiveOpen, setResponsiveOpen] = useState(false);
  const [patternsOpen, setPatternsOpen] = useState(false);
  const [linkedOpen, setLinkedOpen] = useState(false);

  const allowedTypeSet = allowedWidgetTypes
    ? new Set<WidgetType>(allowedWidgetTypes)
    : null;
  const filteredWidgets = WIDGET_ENTRIES.filter(
    (w) =>
      (allowComponentInstances || w.type !== "componentInstance") &&
      (!allowedTypeSet || allowedTypeSet.has(w.type)) &&
      (!search || w.label.includes(search)),
  );

  return (
    <aside className="flex w-[272px] shrink-0 flex-col overflow-hidden border-e border-gray-200 bg-white">
      {/* Panel header */}
      <div className="shrink-0 border-b border-gray-100 px-4 pt-3 pb-2.5">
        <div className="flex items-baseline justify-between">
          <p className="text-[13px] font-bold text-slate-900">
            {t.widgetLibrary}
          </p>
          <span className="text-[11px] text-slate-400">{t.dragToCanvas}</span>
        </div>

        {/* Search */}
        <div className="relative mt-2.5">
          <div className="pointer-events-none absolute inset-y-0 end-2.5 flex items-center text-slate-400">
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.35-4.35" />
            </svg>
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.widgetSearchPlaceholder}
            className="w-full rounded-md border border-gray-200 bg-gray-50 py-1.5 pe-8 ps-3 text-xs text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-1 focus:ring-indigo-400"
            dir="rtl"
          />
        </div>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-auto">
        {/* Widget grid */}
        <div className="px-4 py-3">
          {filteredWidgets.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-400">
              {search}…
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {filteredWidgets.map(({ type, icon, label }) => (
                <div
                  key={type}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData("application/x-widget-type", type);
                    e.dataTransfer.effectAllowed = "copy";
                  }}
                  className="group flex cursor-grab flex-col items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-3 py-3.5 text-center transition-all active:cursor-grabbing hover:border-indigo-300 hover:bg-indigo-50 select-none"
                >
                  <span className="text-slate-500 transition-colors group-hover:text-indigo-600">
                    {icon}
                  </span>
                  <span className="text-[11.5px] leading-tight text-slate-700 group-hover:text-indigo-700">
                    {label}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Drag hint (compact) */}
          <p className="mt-2.5 text-[11px] leading-5 text-slate-400">
            {selectedSectionIndex >= 0
              ? `${t.selectedSection}: ${visualEditorT.sectionLabel} ${selectedSectionIndex + 1} · ${t.dragToCanvas}`
              : t.dragToCanvas}
          </p>
        </div>

        {/* Navigator — collapsible */}
        <div className="border-t border-gray-100">
          <button
            type="button"
            onClick={() => setNavOpen((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-2.5 text-left"
          >
            <span className="text-[12.5px] font-semibold text-slate-700">
              {t.navigator.title}
            </span>
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`shrink-0 text-slate-400 transition-transform ${navOpen ? "rotate-0" : "-rotate-90"}`}
              aria-hidden
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          {navOpen && (
            <div className="px-4 pb-3">
              <EditorNavigatorPanel
                sections={sections}
                selectedSectionId={selectedSectionId}
                selectedWidgetId={selectedWidgetId}
                onSelectSection={onSelectSection}
                onSelectWidget={onSelectWidget}
              />
            </div>
          )}
        </div>

        {/* Responsive tools — collapsible */}
        <div className="border-t border-gray-100">
          <button
            type="button"
            onClick={() => setResponsiveOpen((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-2.5 text-left"
          >
            <span className="text-[12.5px] font-semibold text-slate-700">
              {responsiveToolsT.title}
            </span>
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`shrink-0 text-slate-400 transition-transform ${responsiveOpen ? "rotate-0" : "-rotate-90"}`}
              aria-hidden
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          {responsiveOpen && (
            <div className="px-4 pb-4">
              <p className="mb-2 text-[11px] leading-5 text-slate-400">
                {responsiveToolsT.overwriteNote}
              </p>
              <div className="grid gap-1.5">
                {COPY_PAIRS.map(([from, to]) => (
                  <button
                    key={`${from}-${to}`}
                    type="button"
                    onClick={() => onCopyBreakpointLayout(from, to)}
                    className="rounded border border-gray-200 bg-white px-3 py-1.5 text-right text-[11.5px] font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50"
                  >
                    {copyPairLabel(from, to)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Section patterns — collapsible (Phase 6AD) */}
        <div className="border-t border-gray-100">
          <button
            type="button"
            onClick={() => setPatternsOpen((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-2.5 text-left"
          >
            <span className="text-[12.5px] font-semibold text-slate-700">
              {t.sectionPattern.patternsPanelTitle}
            </span>
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`shrink-0 text-slate-400 transition-transform ${patternsOpen ? "rotate-0" : "-rotate-90"}`}
              aria-hidden
            >
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>
          {patternsOpen && (
            <div className="px-4 pb-4">
              <p className="mb-2 text-[11px] leading-5 text-slate-400">
                {t.sectionPattern.patternsPanelDescription}
              </p>
              <InsertSectionPatternPanel onInsertSections={onInsertSections} />
            </div>
          )}
        </div>

        {/* Linked reusable components — collapsible (Phase X5.7) */}
        {showLinkedComponents && onInsertComponent ? (
          <div className="border-t border-gray-100">
            <button
              type="button"
              onClick={() => setLinkedOpen((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-2.5 text-left"
            >
              <span className="text-[12.5px] font-semibold text-slate-700">
                {t.linkedComponent.panelTitle}
              </span>
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`shrink-0 text-slate-400 transition-transform ${linkedOpen ? "rotate-0" : "-rotate-90"}`}
                aria-hidden
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
            {linkedOpen && (
              <div className="px-4 pb-4">
                <p className="mb-2 text-[11px] leading-5 text-slate-400">
                  {t.linkedComponent.panelDescription}
                </p>
                <InsertLinkedComponentPanel
                  onInsertComponent={onInsertComponent}
                />
              </div>
            )}
          </div>
        ) : null}
      </div>
    </aside>
  );
}
