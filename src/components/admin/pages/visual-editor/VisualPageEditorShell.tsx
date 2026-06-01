"use client";

/**
 * VisualPageEditorShell — Phase 7C
 *
 * Orchestrates the full-screen visual editor.  All state and action logic
 * lives in `usePageEditorState`.  Rendering is delegated to four focused
 * shell sub-components:
 *
 *   EditorTopBar          — light top toolbar with publish + page settings toggle
 *   EditorLeftSidebar     — draggable widget palette, navigator, responsive tools
 *   EditorRightInspector  — widget/section inspector + page settings panel
 *   EditorSectionsDock    — bottom horizontal section thumbnail strip
 *
 * Layout (RTL flex):
 *   [EditorLeftSidebar 272px] [canvas flex-1] [EditorRightInspector 300px]
 *   + EditorSectionsDock full-width at bottom
 *
 * Phase 7C changes:
 *   - Drag-to-add widgets from palette to canvas (no more click-to-add)
 *   - Publish from editor (saves draft first if dirty)
 *   - Page settings panel in inspector (toggled from top bar)
 *   - Canvas shows each section as its own card (no outer white wrapper)
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import type { GridPageLayout } from "@/lib/grid-cms/schema";
import type { MediaAssetMap } from "@/lib/media/media-assets";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import type { ActiveEntryContext } from "@/components/admin/pages/inspector/bindings/WidgetPropBindingPanel";
import { he } from "@/lib/i18n/he";
import { GridVisualEditor } from "./GridVisualEditor";
import { usePageEditorState } from "./usePageEditorState";
import { EditorLeftSidebar } from "./shell/EditorLeftSidebar";
import { EditorRightInspector } from "./shell/EditorRightInspector";
import { EditorSectionsDock } from "./shell/EditorSectionsDock";
import { EditorTopBar } from "./shell/EditorTopBar";
import type {
  TemplateEntryOption,
  TemplatePreviewLoadStatus,
} from "./shell/TemplatePreviewEntrySelector";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

type Props = {
  pageId: string;
  initialLayout: GridPageLayout;
  title: string;
  slug: string;
  status: "draft" | "published" | "archived";
  seoTitle?: string | null;
  seoDescription?: string | null;
  mediaAssets?: MediaAssetMap;
  reusableComponents?: ReusableComponentMap;
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function VisualPageEditorShell({
  pageId,
  initialLayout,
  title,
  slug,
  status,
  seoTitle,
  seoDescription,
  mediaAssets,
  reusableComponents,
}: Props) {
  const t = he.admin.pages.detail.fullScreenEditor;
  const responsiveToolsT = t.responsiveTools;

  const [showPageSettings, setShowPageSettings] = useState(false);

  // ---------------------------------------------------------------------------
  // Page-level active entry context (Phase 6M)
  //
  // Keeps a shared "currently selected entry" per content type key so that all
  // binding panels on the page stay in sync without persisting anything or
  // marking the layout dirty.
  // ---------------------------------------------------------------------------

  const [activeEntryByContentType, setActiveEntryByContentType] = useState<
    Record<string, string | null>
  >({});

  const setActiveEntryForContentType = useCallback(
    (contentTypeKey: string, entryId: string | null) => {
      setActiveEntryByContentType((prev) => ({
        ...prev,
        [contentTypeKey]: entryId,
      }));
    },
    [],
  );

  const activeEntryContext = useMemo<ActiveEntryContext>(
    () => ({ activeEntryByContentType, setActiveEntryForContentType }),
    [activeEntryByContentType, setActiveEntryForContentType],
  );

  // ---------------------------------------------------------------------------
  // Template preview state (Phase 6T)
  //
  // On mount, fetch this page's template assignment.  If assigned, also fetch
  // entries for the template's content type so the top-bar entry selector can
  // be populated.  Does NOT set layout dirty; does NOT trigger draft save.
  // ---------------------------------------------------------------------------

  const [templatePreviewStatus, setTemplatePreviewStatus] =
    useState<TemplatePreviewLoadStatus>("loading");
  const [templatePreviewContentTypeKey, setTemplatePreviewContentTypeKey] =
    useState<string | null>(null);
  const [templatePreviewEntries, setTemplatePreviewEntries] = useState<
    TemplateEntryOption[]
  >([]);

  useEffect(() => {
    let cancelled = false;

    async function loadTemplatePreview() {
      setTemplatePreviewStatus("loading");
      try {
        // 1. Fetch template assignment for this page.
        const tplResp = await fetch(`/admin/pages/${pageId}/template`);
        const tplJson = (await tplResp.json()) as {
          ok?: boolean;
          template?: { contentTypeId: string } | null;
          contentTypes?: Array<{ id: string; key: string; label: string }>;
        };
        if (cancelled) return;

        if (!tplResp.ok || !tplJson.ok || !tplJson.template) {
          // Page is not assigned as a template — hide the selector.
          setTemplatePreviewStatus("none");
          setTemplatePreviewContentTypeKey(null);
          setTemplatePreviewEntries([]);
          return;
        }

        // 2. Resolve content type key from the template's contentTypeId.
        const ct = (tplJson.contentTypes ?? []).find(
          (c) => c.id === tplJson.template!.contentTypeId,
        );
        const ctKey = ct?.key ?? null;
        if (!ctKey) {
          setTemplatePreviewStatus("none");
          setTemplatePreviewContentTypeKey(null);
          return;
        }

        setTemplatePreviewContentTypeKey(ctKey);

        // 3. Fetch entries for this content type.
        const entriesResp = await fetch(
          `/admin/content-engine/types/${encodeURIComponent(ctKey)}/entries/list`,
        );
        const entriesJson = (await entriesResp.json()) as {
          ok?: boolean;
          entries?: TemplateEntryOption[];
        };
        if (cancelled) return;

        if (!entriesResp.ok || !entriesJson.ok) {
          setTemplatePreviewStatus("error");
          return;
        }

        setTemplatePreviewEntries(entriesJson.entries ?? []);
        setTemplatePreviewStatus("ready");
      } catch {
        if (!cancelled) setTemplatePreviewStatus("error");
      }
    }

    void loadTemplatePreview();
    return () => {
      cancelled = true;
    };
  }, [pageId]);

  // Currently selected preview entry id (comes from existing ActiveEntryContext).
  const selectedPreviewEntryId: string | null = templatePreviewContentTypeKey
    ? (activeEntryByContentType[templatePreviewContentTypeKey] ?? null)
    : null;

  // Update ActiveEntryContext when the user picks an entry in the top-bar selector.
  const handlePreviewEntryChange = useCallback(
    (entryId: string | null) => {
      if (templatePreviewContentTypeKey) {
        setActiveEntryForContentType(templatePreviewContentTypeKey, entryId);
      }
    },
    [templatePreviewContentTypeKey, setActiveEntryForContentType],
  );

  const {
    activeBreakpoint,
    addSection: handleAddSection,
    addWidget: handleAddWidget,
    backToSettings: handleBackToSettings,
    copyBreakpointLayout: handleCopyBreakpointLayout,
    deleteSelectedWidget: handleDeleteSelectedWidget,
    duplicateSelectedWidget: handleDuplicateSelectedWidget,
    insertSectionsFromPattern: handleInsertSectionsFromPattern,
    isDirty,
    layout,
    publishPage: handlePublish,
    publishStatus,
    removeSelectedSection: handleRemoveSelectedSection,
    saveDraft: handleSave,
    saveStatus,
    selectedSection,
    selectedSectionId,
    selectedSectionIndex,
    selectedWidgetId,
    selectedWidgetMatch,
    selectSection: handleSelectSection,
    selectWidget: handleSelectWidget,
    setActiveBreakpoint,
    setZoom,
    updateLayout: handleLayoutChange,
    updateSelectedSectionSettings: handleSectionSettingsChange,
    updateSelectedWidgetProps: handleWidgetPropsChange,
    zoom,
  } = usePageEditorState({
    pageId,
    initialLayout,
    confirmMessages: {
      deleteWidget: t.deleteWidgetConfirmation,
      leaveWithoutSaving: t.leaveWithoutSavingConfirmation,
      removeSection: t.removeSectionConfirmation,
      responsiveCopy: responsiveToolsT.copyConfirm,
    },
  });

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex min-h-screen flex-col bg-gray-100 text-slate-900"
    >
      <EditorTopBar
        title={title}
        slug={slug}
        status={status}
        activeBreakpoint={activeBreakpoint}
        zoom={zoom}
        isDirty={isDirty}
        saveStatus={saveStatus}
        publishStatus={publishStatus}
        showPageSettings={showPageSettings}
        onBreakpointChange={setActiveBreakpoint}
        onZoomChange={setZoom}
        onSave={handleSave}
        onPublish={handlePublish}
        onTogglePageSettings={() => setShowPageSettings((v) => !v)}
        onBack={handleBackToSettings}
        templatePreviewStatus={templatePreviewStatus}
        templatePreviewEntries={templatePreviewEntries}
        selectedPreviewEntryId={selectedPreviewEntryId}
        onPreviewEntryChange={handlePreviewEntryChange}
      />

      <div className="flex min-h-0 flex-1">
        <EditorLeftSidebar
          sections={layout.sections}
          selectedSectionId={selectedSectionId}
          selectedSectionIndex={selectedSectionIndex}
          selectedWidgetId={selectedWidgetId}
          onSelectSection={handleSelectSection}
          onSelectWidget={(sectionId, widgetId) => {
            handleSelectSection(sectionId);
            handleSelectWidget(widgetId);
          }}
          onAddSection={handleAddSection}
          onCopyBreakpointLayout={handleCopyBreakpointLayout}
          onInsertSections={handleInsertSectionsFromPattern}
        />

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
            zoom={zoom}
            variant="canvas"
            onAddWidget={handleAddWidget}
            mediaAssets={mediaAssets}
            reusableComponents={reusableComponents}
          />
        </main>

        <EditorRightInspector
          pageId={pageId}
          pageSlug={slug}
          pageTitle={title}
          pageSeoTitle={seoTitle}
          pageSeoDescription={seoDescription}
          showPageSettings={showPageSettings}
          selectedWidgetMatch={selectedWidgetMatch}
          selectedSection={selectedSection}
          selectedSectionIndex={selectedSectionIndex}
          sectionCount={layout.sections.length}
          onWidgetPropsChange={handleWidgetPropsChange}
          onSectionSettingsChange={handleSectionSettingsChange}
          onDuplicateWidget={handleDuplicateSelectedWidget}
          onDeleteWidget={handleDeleteSelectedWidget}
          onRemoveSection={handleRemoveSelectedSection}
          activeEntryContext={activeEntryContext}
          reusableComponents={reusableComponents}
        />
      </div>

      <EditorSectionsDock
        sections={layout.sections}
        selectedSectionId={selectedSectionId}
        onSelectSection={handleSelectSection}
        onAddSection={handleAddSection}
      />
    </div>
  );
}
