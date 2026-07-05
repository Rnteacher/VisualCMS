"use client";

/**
 * EditorRightInspector — Phase 7C / Phase 6S
 *
 * Visually-left panel (RTL) matching the Claude Design properties panel.
 * Phase 7C adds: page settings panel mode (toggled from top bar).
 * Phase 6S adds: template assignment section in the page settings panel.
 *
 * All display strings come from he.ts — no Hebrew is hard-coded here.
 * Owns: active tab index + page settings form state (local UI state).
 */

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { WidgetPropsEditor } from "@/components/admin/pages/WidgetPropsEditor";
import type { ActiveEntryContext } from "@/components/admin/pages/inspector/bindings/WidgetPropBindingPanel";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import type { WidgetPartialProps } from "@/lib/grid-cms/editor-utils";
import type { WidgetAnimation } from "@/lib/grid-cms/animation";
import type {
  GridSection,
  GridSectionSettings,
  WidgetInstance,
} from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";
import { normalizeSectionAnchorId } from "@/lib/grid-cms/section-style";
import { SaveSectionPatternForm } from "@/components/admin/pages/visual-editor/section-patterns/SaveSectionPatternForm";
import { WidgetDesignControls } from "@/components/admin/pages/inspector/design/WidgetDesignControls";
import { WidgetAdvancedControls } from "@/components/admin/pages/inspector/advanced/WidgetAdvancedControls";
import type { DesignAdvanced, DesignStyle } from "@/lib/grid-cms/design-style";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const t = he.admin.pages.detail.fullScreenEditor;
const sectionSettingsT = he.admin.pages.detail.structuredEditor.sectionSettings;
const widgetLabels = he.admin.pages.detail.structuredEditor.widgetLabels;
const visualEditorT = he.admin.pages.detail.visualEditor;
const tabsT = t.inspectorTabs;

function getShortId(id: string, length = 8): string {
  return id.substring(Math.max(0, id.length - length));
}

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
const PADDING_X_OPTIONS: (GridSectionSettings["paddingX"] | "")[] = [
  "",
  "none",
  "sm",
  "md",
  "lg",
  "xl",
];

const selectClass =
  "w-full rounded-md border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-[12.5px] text-slate-900 outline-none transition-colors focus:border-indigo-400 focus:bg-white focus:ring-1 focus:ring-indigo-400";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

type SelectedWidgetMatch = { sectionId: string; widget: WidgetInstance };

type Props = {
  pageId: string;
  pageSlug: string;
  pageTitle: string;
  pageSeoTitle?: string | null;
  pageSeoDescription?: string | null;
  showPageSettings: boolean;
  selectedWidgetMatch: SelectedWidgetMatch | null;
  selectedSection: GridSection | null;
  selectedSectionIndex: number;
  sectionCount: number;
  onWidgetPropsChange: (nextProps: WidgetPartialProps) => void;
  onWidgetStyleChange: (nextStyle: Partial<DesignStyle> | undefined) => void;
  onWidgetAdvancedChange: (nextAdvanced: Partial<DesignAdvanced> | undefined) => void;
  /** Phase B2 — sets the selected widget's entrance animation. */
  onWidgetAnimationChange?: (nextAnimation: WidgetAnimation | undefined) => void;
  /** Phase W3 — sets the selected widget's visual preset id. */
  onWidgetPresetChange?: (nextPresetId: string | undefined) => void;
  onSectionSettingsChange: (settings: Partial<GridSectionSettings>) => void;
  onDuplicateWidget: () => void;
  onDeleteWidget: () => void;
  onRemoveSection: () => void;
  /**
   * A counter bumped by the canvas toolbar's "Advanced" action. On each change
   * the inspector switches to its Advanced tab (index 2). Undefined/0 = no-op.
   */
  openAdvancedSignal?: number;
  /**
   * True when the selected widget has the canvas floating design toolbar (top-
   * level widgets). The Design tab then trims the controls the toolbar already
   * offers, keeping only advanced/precise ones. Nested widgets (no toolbar) omit
   * this so the Design tab stays their full design surface.
   */
  designCompact?: boolean;
  /** Optional page-level active entry context. See WidgetPropBindingPanel. */
  activeEntryContext?: ActiveEntryContext;
  reusableComponents?: ReusableComponentMap;
  /** Optional unit-level settings shown only by adapters that provide it. */
  unitSettingsPanel?: ReactNode;
  /** Enters the focused nested-panel editor for a container widget (X7L-B). */
  onEnterNestedPanelEdit?: (containerWidgetId: string, panelId: string) => void;
  /** Live-resolves a picked CardsGrid linked Card source into preview (X7N-F). */
  onResolveLinkedCardSource?: (componentId: string) => void;
  /**
   * Creates (or converts a local card into) a Card source for a CardsGrid slot,
   * publishes it, resolves it into preview, and returns its id (X7N-H).
   */
  onCreateCardSource?: (input?: {
    layout?: GridSection[];
    name?: string;
  }) => Promise<{ ok: true; componentId: string } | { ok: false }>;
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function EditorRightInspector({
  pageId,
  pageSlug,
  pageTitle,
  pageSeoTitle,
  pageSeoDescription,
  showPageSettings,
  selectedWidgetMatch,
  selectedSection,
  selectedSectionIndex,
  sectionCount,
  onWidgetPropsChange,
  onWidgetStyleChange,
  onWidgetAdvancedChange,
  onWidgetAnimationChange,
  onWidgetPresetChange,
  onSectionSettingsChange,
  onDuplicateWidget,
  onDeleteWidget,
  onRemoveSection,
  openAdvancedSignal,
  designCompact,
  activeEntryContext,
  reusableComponents,
  unitSettingsPanel,
  onEnterNestedPanelEdit,
  onResolveLinkedCardSource,
  onCreateCardSource,
}: Props) {
  const [activeTab, setActiveTab] = useState(0);

  const tabs = [tabsT.content, tabsT.design, tabsT.advanced];

  // The canvas "Advanced" toolbar action bumps `openAdvancedSignal`; jump to the
  // Advanced tab (index 2) each time it changes. Skip the initial mount (0).
  useEffect(() => {
    if (!openAdvancedSignal) return;
    setActiveTab(2);
  }, [openAdvancedSignal]);

  return (
    <aside className="flex w-[300px] shrink-0 flex-col overflow-hidden border-s border-gray-200 bg-white">
      {/* Panel header */}
      <div className="shrink-0 border-b border-gray-100 px-4 py-3">
        <div className="flex items-center justify-between">
          <p className="text-[13px] font-bold text-slate-900">
            {showPageSettings ? t.pageSettings : t.inspector}
          </p>
          {selectedWidgetMatch && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onDuplicateWidget}
                title={t.duplicateWidget}
                aria-label={t.duplicateWidget}
                className="flex h-7 w-7 items-center justify-center rounded text-slate-500 transition-colors hover:bg-gray-100 hover:text-slate-800"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <rect x="9" y="9" width="13" height="13" rx="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
              </button>
              <button
                type="button"
                onClick={onDeleteWidget}
                title={t.deleteWidget}
                aria-label={t.deleteWidget}
                className="flex h-7 w-7 items-center justify-center rounded text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden
                >
                  <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                </svg>
              </button>
            </div>
          )}
        </div>

        {/* Selected element chip — hidden in page settings mode */}
        {!showPageSettings && selectedWidgetMatch ? (
          <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-indigo-100 bg-indigo-50 px-2.5 py-2">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-indigo-600 text-white">
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
              </svg>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-semibold text-slate-900">
                {widgetLabels[selectedWidgetMatch.widget.type]}
              </p>
              <p
                dir="ltr"
                className="font-mono text-[10.5px] text-slate-400"
              >
                #{getShortId(selectedWidgetMatch.widget.id)}
              </p>
            </div>
          </div>
        ) : !showPageSettings && selectedSection ? (
          <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-sky-100 bg-sky-50 px-2.5 py-2">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-sky-600 text-white">
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M12 2H2v10h10V2zM22 2h-8v10h8V2zM12 14H2v8h10v-8zM22 14h-8v8h8v-8z" />
              </svg>
            </div>
            <div>
              <p className="text-[12px] font-semibold text-slate-900">
                {t.selectedSection}: {visualEditorT.sectionLabel}{" "}
                {selectedSectionIndex + 1}
              </p>
            </div>
          </div>
        ) : null}
      </div>

      {/* Content tabs — hidden in page settings mode */}
      {!showPageSettings && (selectedWidgetMatch || selectedSection) && (
        <div className="flex shrink-0 border-b border-gray-100">
          {tabs.map((label, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setActiveTab(i)}
              className={`flex-1 py-2.5 text-xs font-semibold transition-colors ${
                activeTab === i
                  ? "border-b-2 border-indigo-600 text-indigo-600"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {/* Scrollable body */}
      <div className="flex-1 overflow-auto px-4 py-3">
        {unitSettingsPanel && !showPageSettings ? (
          <div className="mb-3">{unitSettingsPanel}</div>
        ) : null}
        {showPageSettings ? (
          <PageSettingsPanel
            pageId={pageId}
            pageTitle={pageTitle}
            pageSlug={pageSlug}
            pageSeoTitle={pageSeoTitle ?? null}
            pageSeoDescription={pageSeoDescription ?? null}
          />
        ) : selectedWidgetMatch ? (
          <WidgetInspector
            pageId={pageId}
            pageSlug={pageSlug}
            match={selectedWidgetMatch}
            onChange={onWidgetPropsChange}
            onStyleChange={onWidgetStyleChange}
            onAdvancedChange={onWidgetAdvancedChange}
            onAnimationChange={onWidgetAnimationChange}
            onPresetChange={onWidgetPresetChange}
            designCompact={designCompact}
            activeTab={activeTab}
            tabsT={tabsT}
            activeEntryContext={activeEntryContext}
            reusableComponents={reusableComponents}
            onEnterNestedPanelEdit={onEnterNestedPanelEdit}
            onResolveLinkedCardSource={onResolveLinkedCardSource}
            onCreateCardSource={onCreateCardSource}
          />
        ) : selectedSection ? (
          <SectionInspector
            section={selectedSection}
            sectionIndex={selectedSectionIndex}
            sectionCount={sectionCount}
            onChange={onSectionSettingsChange}
            onRemove={onRemoveSection}
            activeTab={activeTab}
            tabsT={tabsT}
          />
        ) : (
          <EmptyPrompt />
        )}
      </div>
    </aside>
  );
}

// ---------------------------------------------------------------------------
// Sub-views
// ---------------------------------------------------------------------------

function WidgetInspector({
  pageId,
  pageSlug,
  match,
  onChange,
  onStyleChange,
  onAdvancedChange,
  onAnimationChange,
  onPresetChange,
  designCompact,
  activeTab,
  tabsT,
  activeEntryContext,
  reusableComponents,
  onEnterNestedPanelEdit,
  onResolveLinkedCardSource,
  onCreateCardSource,
}: {
  pageId: string;
  pageSlug: string;
  match: SelectedWidgetMatch;
  onChange: (props: WidgetPartialProps) => void;
  onStyleChange: (nextStyle: Partial<DesignStyle> | undefined) => void;
  onAdvancedChange: (nextAdvanced: Partial<DesignAdvanced> | undefined) => void;
  onAnimationChange?: (nextAnimation: WidgetAnimation | undefined) => void;
  onPresetChange?: (nextPresetId: string | undefined) => void;
  designCompact?: boolean;
  activeTab: number;
  tabsT: typeof he.admin.pages.detail.fullScreenEditor.inspectorTabs;
  activeEntryContext?: ActiveEntryContext;
  reusableComponents?: ReusableComponentMap;
  onEnterNestedPanelEdit?: (containerWidgetId: string, panelId: string) => void;
  onResolveLinkedCardSource?: (componentId: string) => void;
  onCreateCardSource?: (input?: {
    layout?: GridSection[];
    name?: string;
  }) => Promise<{ ok: true; componentId: string } | { ok: false }>;
}) {
  if (activeTab === 1) {
    return (
      <WidgetDesignControls
        widget={match.widget}
        onStyleChange={onStyleChange}
        onPresetChange={onPresetChange}
        onPropsChange={onChange}
        compact={designCompact}
      />
    );
  }
  if (activeTab === 2) {
    return (
      <WidgetAdvancedControls
        widget={match.widget}
        onAdvancedChange={onAdvancedChange}
        onStyleChange={onStyleChange}
        onAnimationChange={onAnimationChange}
      />
    );
  }
  return (
    <WidgetPropsEditor
      key={match.widget.id}
      widget={match.widget}
      onChange={onChange}
      pageId={pageId}
      pageSlug={pageSlug}
      activeEntryContext={activeEntryContext}
      reusableComponents={reusableComponents}
      onEnterNestedPanelEdit={onEnterNestedPanelEdit}
      onResolveLinkedCardSource={onResolveLinkedCardSource}
      onCreateCardSource={onCreateCardSource}
    />
  );
}

function SectionInspector({
  section,
  sectionIndex,
  sectionCount,
  onChange,
  onRemove,
  activeTab,
  tabsT,
}: {
  section: GridSection;
  sectionIndex: number;
  sectionCount: number;
  onChange: (settings: Partial<GridSectionSettings>) => void;
  onRemove: () => void;
  activeTab: number;
  tabsT: typeof he.admin.pages.detail.fullScreenEditor.inspectorTabs;
}) {
  // Local state for the raw anchor ID input — allows smooth typing without
  // normalising on every keystroke. Normalize and commit on blur.
  const [anchorInput, setAnchorInput] = useState(
    section.settings.anchorId ?? "",
  );

  // Sync local state when the selected section changes.
  useEffect(() => {
    setAnchorInput(section.settings.anchorId ?? "");
  }, [section.id, section.settings.anchorId]);

  function handleAnchorBlur() {
    const normalized = normalizeSectionAnchorId(anchorInput);
    // Update the displayed input to the clean normalized form.
    setAnchorInput(normalized ?? "");
    // Propagate the normalized value (or undefined to clear) to the layout.
    onChange({ anchorId: normalized });
  }

  const anchorInputClass =
    "w-full rounded-md border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-[12.5px] text-slate-900 outline-none font-mono transition-colors focus:border-indigo-400 focus:bg-white focus:ring-1 focus:ring-indigo-400 placeholder:font-sans placeholder:text-slate-400";

  if (activeTab === 0) {
    return (
      <div className="space-y-3">
        {/* Section identity info */}
        <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 space-y-1">
          <p className="text-[11.5px] font-semibold text-slate-500">
            {sectionSettingsT.title}
          </p>
          <div className="flex flex-col gap-0.5 text-xs text-slate-700">
            <p>
              {visualEditorT.sectionLabel} {sectionIndex + 1}
            </p>
            <p dir="ltr" className="font-mono text-[10.5px] text-slate-400">
              #{getShortId(section.id)}
            </p>
            <p className="text-slate-400 mt-1">
              {sectionSettingsT.widgetsInSection}: {section.widgets.length}
            </p>
          </div>
        </div>

        {/* Save as pattern — Phase 6AC */}
        <SaveSectionPatternForm key={section.id} section={section} />

        {/* Remove section */}
        <div className="rounded-lg border border-red-100 bg-red-50 p-3">
          <button
            type="button"
            onClick={onRemove}
            disabled={sectionCount <= 1}
            className="w-full rounded-md border border-red-600 bg-red-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-500 disabled:cursor-not-allowed disabled:border-gray-300 disabled:bg-gray-300"
          >
            {t.removeSection}
          </button>
          {sectionCount <= 1 ? (
            <p className="mt-2 text-[11px] leading-5 text-slate-500">
              {t.cannotRemoveLastSection}
            </p>
          ) : null}
        </div>
      </div>
    );
  }

  if (activeTab === 1) {
    return (
      <div className="space-y-3">
        <div className="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
          <p className="text-[12px] font-bold text-slate-800 pb-1 border-b border-gray-150">
            {sectionSettingsT.designGroupTitle}
          </p>

          <label className="flex flex-col gap-1">
            <span className="text-[11.5px] font-medium text-slate-500">
              {sectionSettingsT.maxWidth}
            </span>
            <select
              value={section.settings.maxWidth}
              onChange={(e) =>
                onChange({
                  maxWidth: e.target.value as GridSectionSettings["maxWidth"],
                })
              }
              className={selectClass}
            >
              {MAX_WIDTH_OPTIONS.map((v) => (
                <option key={v} value={v}>
                  {sectionSettingsT.maxWidthOptions[v]}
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
              onChange={(e) =>
                onChange({
                  background: e.target.value as GridSectionSettings["background"],
                })
              }
              className={selectClass}
            >
              {BACKGROUND_OPTIONS.map((v) => (
                <option key={v} value={v}>
                  {sectionSettingsT.backgroundOptions[v]}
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
              onChange={(e) =>
                onChange({
                  paddingY: e.target.value as GridSectionSettings["paddingY"],
                })
              }
              className={selectClass}
            >
              {PADDING_Y_OPTIONS.map((v) => (
                <option key={v} value={v}>
                  {sectionSettingsT.paddingYOptions[v]}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-[11.5px] font-medium text-slate-500">
              {sectionSettingsT.paddingX}
            </span>
            <select
              value={section.settings.paddingX ?? ""}
              onChange={(e) =>
                onChange({
                  paddingX: e.target.value === "" ? undefined : (e.target.value as GridSectionSettings["paddingX"]),
                })
              }
              className={selectClass}
            >
              {PADDING_X_OPTIONS.map((v) => (
                <option key={v} value={v}>
                  {sectionSettingsT.paddingXOptions[v || "default"]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
    );
  }

  if (activeTab === 2) {
    return (
      <div className="space-y-3">
        <div className="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
          <p className="text-[12px] font-bold text-slate-800 pb-1 border-b border-gray-150">
            {sectionSettingsT.advancedGroupTitle}
          </p>

          {/* Anchor ID input — Phase 6AG2 */}
          <div className="flex flex-col gap-1">
            <label
              htmlFor={`anchor-id-${section.id}`}
              className="text-[11.5px] font-medium text-slate-500"
            >
              {sectionSettingsT.anchorIdLabel}
            </label>
            <input
              id={`anchor-id-${section.id}`}
              type="text"
              dir="ltr"
              value={anchorInput}
              onChange={(e) => setAnchorInput(e.target.value)}
              onBlur={handleAnchorBlur}
              placeholder={sectionSettingsT.anchorIdPlaceholder}
              className={anchorInputClass}
              autoComplete="off"
              spellCheck={false}
            />
            <p className="text-[10.5px] leading-4 text-slate-400">
              {sectionSettingsT.anchorIdHint}
            </p>
          </div>

          {/* #14 — render this section as a page-level overlay (modal / drawer). */}
          <label className="flex flex-col gap-1">
            <span className="text-[11.5px] font-medium text-slate-500">
              {sectionSettingsT.overlayLabel}
            </span>
            <select
              value={section.settings.overlay ?? ""}
              onChange={(e) =>
                onChange({
                  overlay:
                    e.target.value === ""
                      ? undefined
                      : (e.target.value as GridSectionSettings["overlay"]),
                })
              }
              className={selectClass}
            >
              <option value="">{sectionSettingsT.overlayNone}</option>
              <option value="modal">{sectionSettingsT.overlayModal}</option>
              <option value="offCanvas">{sectionSettingsT.overlayOffCanvas}</option>
            </select>
            <p className="text-[10.5px] leading-4 text-slate-400">
              {sectionSettingsT.overlayHint}
            </p>
          </label>
        </div>
      </div>
    );
  }

  return null;
}

// ---------------------------------------------------------------------------
// Page Settings Panel
// ---------------------------------------------------------------------------

type PageSettingsStatus = "idle" | "saving" | "saved" | "error";

function PageSettingsPanel({
  pageId,
  pageTitle,
  pageSlug,
  pageSeoTitle,
  pageSeoDescription,
}: {
  pageId: string;
  pageTitle: string;
  pageSlug: string;
  pageSeoTitle: string | null;
  pageSeoDescription: string | null;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(pageTitle);
  const [slug, setSlug] = useState(pageSlug);
  const [seoTitle, setSeoTitle] = useState(pageSeoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(pageSeoDescription ?? "");
  const [status, setStatus] = useState<PageSettingsStatus>("idle");

  const inputClass =
    "w-full rounded-md border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-[12.5px] text-slate-900 outline-none transition-colors focus:border-indigo-400 focus:bg-white focus:ring-1 focus:ring-indigo-400";

  async function handleSave() {
    setStatus("saving");
    try {
      const response = await fetch(`/admin/pages/${pageId}/metadata`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          slug,
          seoTitle: seoTitle || null,
          seoDescription: seoDescription || null,
        }),
      });
      const result = (await response.json()) as { ok?: boolean };
      if (!response.ok || !result.ok) {
        setStatus("error");
        return;
      }
      setStatus("saved");
      router.refresh();
    } catch {
      setStatus("error");
    }
  }

  const saveLabel =
    status === "saving"
      ? t.saving
      : status === "saved"
        ? t.pageSettingsSaved
        : status === "error"
          ? t.pageSettingsFailed
          : t.savePageSettings;

  const saveBtnClass =
    status === "saved"
      ? "bg-emerald-600 hover:bg-emerald-500"
      : status === "error"
        ? "bg-red-600 hover:bg-red-500"
        : "bg-indigo-600 hover:bg-indigo-500";

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 space-y-3">
        <label className="flex flex-col gap-1">
          <span className="text-[11.5px] font-medium text-slate-500">
            {t.pageTitleLabel}
          </span>
          <input
            type="text"
            value={title}
            onChange={(e) => { setTitle(e.target.value); setStatus("idle"); }}
            className={inputClass}
            dir="rtl"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11.5px] font-medium text-slate-500">
            {t.pageSlugLabel}
          </span>
          <input
            type="text"
            value={slug}
            onChange={(e) => { setSlug(e.target.value); setStatus("idle"); }}
            className={inputClass}
            dir="ltr"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11.5px] font-medium text-slate-500">
            {t.pageSeoTitleLabel}
          </span>
          <input
            type="text"
            value={seoTitle}
            onChange={(e) => { setSeoTitle(e.target.value); setStatus("idle"); }}
            className={inputClass}
            dir="rtl"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-[11.5px] font-medium text-slate-500">
            {t.pageSeoDescriptionLabel}
          </span>
          <textarea
            value={seoDescription}
            onChange={(e) => { setSeoDescription(e.target.value); setStatus("idle"); }}
            rows={3}
            className={`${inputClass} resize-none`}
            dir="rtl"
          />
        </label>
      </div>

      <button
        type="button"
        onClick={handleSave}
        disabled={status === "saving"}
        className={`w-full rounded-md px-3 py-2 text-xs font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${saveBtnClass}`}
      >
        {saveLabel}
      </button>

      {/* Template assignment — independent from metadata save */}
      <PageTemplatePanel pageId={pageId} />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page Template Panel (Phase 6S)
// ---------------------------------------------------------------------------

type ContentTypeOption = { id: string; key: string; label: string };

type TemplateData = {
  template: {
    id: string;
    contentTypeId: string;
    routeBase: string;
  } | null;
  contentTypes: ContentTypeOption[];
};

type TemplateFetchState =
  | { phase: "loading" }
  | { phase: "error"; message: string }
  | { phase: "ready"; data: TemplateData };

type TemplateSaveState = "idle" | "saving" | "saved" | "error";
type TemplateRemoveState = "idle" | "removing" | "removed" | "error";

const templateT = he.admin.pages.detail.fullScreenEditor.templateSettings;

function PageTemplatePanel({ pageId }: { pageId: string }) {
  const [fetchState, setFetchState] = useState<TemplateFetchState>({ phase: "loading" });
  const [selectedContentTypeKey, setSelectedContentTypeKey] = useState("");
  const [routeBase, setRouteBase] = useState("");
  const [saveState, setSaveState] = useState<TemplateSaveState>("idle");
  const [removeState, setRemoveState] = useState<TemplateRemoveState>("idle");
  const [saveError, setSaveError] = useState<string | null>(null);

  // Load template data on mount.
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setFetchState({ phase: "loading" });
      try {
        const response = await fetch(`/admin/pages/${pageId}/template`);
        const json = (await response.json()) as {
          ok?: boolean;
          template?: TemplateData["template"];
          contentTypes?: ContentTypeOption[];
          error?: string;
        };
        if (cancelled) return;
        if (!response.ok || !json.ok) {
          setFetchState({ phase: "error", message: json.error ?? "unknown" });
          return;
        }
        const data: TemplateData = {
          template: json.template ?? null,
          contentTypes: json.contentTypes ?? [],
        };
        setFetchState({ phase: "ready", data });

        // Pre-fill fields if a template is already assigned.
        if (data.template) {
          const ct = data.contentTypes.find(
            (c) => c.id === data.template!.contentTypeId,
          );
          setSelectedContentTypeKey(ct?.key ?? "");
          setRouteBase(data.template.routeBase);
        }
      } catch {
        if (!cancelled) {
          setFetchState({ phase: "error", message: "network_error" });
        }
      }
    }

    void load();
    return () => { cancelled = true; };
  }, [pageId]);

  async function handleSave() {
    if (fetchState.phase !== "ready") return;
    setSaveState("saving");
    setSaveError(null);
    try {
      const response = await fetch(`/admin/pages/${pageId}/template`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentTypeKey: selectedContentTypeKey,
          routeBase,
        }),
      });
      const json = (await response.json()) as {
        ok?: boolean;
        template?: TemplateData["template"];
        error?: string;
      };
      if (!response.ok || !json.ok) {
        setSaveState("error");
        setSaveError(mapTemplateError(json.error));
        return;
      }
      setSaveState("saved");
      // Update local fetch state with the new template.
      setFetchState((prev) => {
        if (prev.phase !== "ready") return prev;
        return { phase: "ready", data: { ...prev.data, template: json.template ?? null } };
      });
    } catch {
      setSaveState("error");
      setSaveError(templateT.errorUnknown);
    }
  }

  async function handleRemove() {
    if (fetchState.phase !== "ready" || !fetchState.data.template) return;
    setRemoveState("removing");
    try {
      const response = await fetch(`/admin/pages/${pageId}/template`, {
        method: "DELETE",
      });
      const json = (await response.json()) as { ok?: boolean; error?: string };
      if (!response.ok || !json.ok) {
        setRemoveState("error");
        return;
      }
      setRemoveState("removed");
      setFetchState((prev) => {
        if (prev.phase !== "ready") return prev;
        return { phase: "ready", data: { ...prev.data, template: null } };
      });
      // Reset fields.
      setSelectedContentTypeKey("");
      setRouteBase("");
      setSaveState("idle");
      setSaveError(null);
    } catch {
      setRemoveState("error");
    }
  }

  function mapTemplateError(error?: string): string {
    switch (error) {
      case "invalid_route_base": return templateT.errorInvalidRouteBase;
      case "reserved_route_base": return templateT.errorReservedRouteBase;
      case "route_base_conflict": return templateT.errorRouteBaseConflict;
      case "active_template_conflict": return templateT.errorActiveTemplateConflict;
      case "content_type_not_found": return templateT.errorContentTypeNotFound;
      default: return templateT.errorUnknown;
    }
  }

  const inputClass =
    "w-full rounded-md border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-[12.5px] text-slate-900 outline-none transition-colors focus:border-indigo-400 focus:bg-white focus:ring-1 focus:ring-indigo-400";

  const isAssigned =
    fetchState.phase === "ready" && !!fetchState.data.template;

  const saveLabel =
    saveState === "saving"
      ? templateT.savingTemplate
      : saveState === "saved"
        ? templateT.templateSaved
        : saveState === "error"
          ? templateT.templateSaveFailed
          : templateT.saveTemplate;

  const saveBtnClass =
    saveState === "saved"
      ? "bg-emerald-600 hover:bg-emerald-500"
      : saveState === "error"
        ? "bg-red-600 hover:bg-red-500"
        : "bg-indigo-600 hover:bg-indigo-500";

  const removeLabel =
    removeState === "removing"
      ? templateT.removingTemplate
      : removeState === "error"
        ? templateT.templateRemoveFailed
        : templateT.removeTemplate;

  return (
    <div className="rounded-lg border border-gray-200 bg-gray-50 p-3 space-y-2.5">
      {/* Section header */}
      <p className="text-[11.5px] font-semibold text-slate-700">
        {templateT.sectionTitle}
      </p>

      {/* Loading state */}
      {fetchState.phase === "loading" && (
        <p className="text-[11.5px] text-slate-400">{templateT.loadingTemplate}</p>
      )}

      {/* Error state */}
      {fetchState.phase === "error" && (
        <p className="text-[11.5px] text-red-500">{templateT.errorUnknown}</p>
      )}

      {/* Ready state */}
      {fetchState.phase === "ready" && (
        <>
          {/* Assignment status badge */}
          <p
            className={`text-[11px] font-medium ${isAssigned ? "text-emerald-600" : "text-slate-400"}`}
          >
            {isAssigned ? templateT.assignedNote : templateT.notAssignedNote}
          </p>

          {/* Explanation */}
          <p className="text-[10.5px] leading-4 text-slate-400">
            {templateT.explanation}
          </p>

          {/* Content type select */}
          {fetchState.data.contentTypes.length === 0 ? (
            <p className="text-[11px] text-amber-600">{templateT.noContentTypes}</p>
          ) : (
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px] font-medium text-slate-500">
                {templateT.contentTypeLabel}
              </span>
              <select
                value={selectedContentTypeKey}
                onChange={(e) => {
                  setSelectedContentTypeKey(e.target.value);
                  setSaveState("idle");
                  setSaveError(null);
                }}
                className={inputClass}
                dir="ltr"
              >
                <option value="">{templateT.chooseContentType}</option>
                {fetchState.data.contentTypes.map((ct) => (
                  <option key={ct.key} value={ct.key}>
                    {ct.label} ({ct.key})
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* Route base input */}
          <label className="flex flex-col gap-1">
            <span className="text-[11.5px] font-medium text-slate-500">
              {templateT.routeBaseLabel}
            </span>
            <input
              type="text"
              value={routeBase}
              onChange={(e) => {
                setRouteBase(e.target.value);
                setSaveState("idle");
                setSaveError(null);
              }}
              placeholder={templateT.routeBaseHint}
              className={inputClass}
              dir="ltr"
            />
          </label>

          {/* Save error */}
          {saveState === "error" && saveError && (
            <p className="text-[11px] text-red-500">{saveError}</p>
          )}

          {/* Save button */}
          <button
            type="button"
            onClick={handleSave}
            disabled={
              saveState === "saving" ||
              !selectedContentTypeKey ||
              !routeBase.trim()
            }
            className={`w-full rounded-md px-3 py-2 text-xs font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${saveBtnClass}`}
          >
            {saveLabel}
          </button>

          {/* Remove button — only shown when a template is assigned */}
          {isAssigned && (
            <button
              type="button"
              onClick={handleRemove}
              disabled={removeState === "removing"}
              className="w-full rounded-md border border-red-300 bg-white px-3 py-2 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {removeLabel}
            </button>
          )}
        </>
      )}
    </div>
  );
}

function EmptyPrompt() {
  return (
    <div className="flex flex-col items-center justify-center py-10 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-gray-100 text-slate-400">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
        </svg>
      </div>
      <p className="text-[12.5px] font-medium text-slate-700">
        {t.noWidgetSelected}
      </p>
      <p className="mt-1 max-w-[180px] text-[11.5px] leading-5 text-slate-400">
        {t.clickWidgetToEdit}
      </p>
    </div>
  );
}
