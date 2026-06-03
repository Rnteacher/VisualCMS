"use client";

/**
 * DesignUnitVisualEditor — Phase X5.11
 *
 * THE single visual editor implementation. There is exactly one of these, and
 * both the page route and the reusable-component route render through it. It
 * owns the entire editor experience:
 *
 *   - top bar, left sidebar, canvas, right inspector, sections dock
 *   - selected section/widget state, breakpoint/zoom, dirty guard
 *   - save / publish / back plumbing (via usePageEditorState + EditorUnitConfig)
 *   - drag/drop, resolved reusable-component previews, resolve-on-insert
 *   - the componentInstance editor frame (owned by the shared canvas)
 *
 * Context differences are expressed ONLY through `config` (EditorUnitConfig) and
 * `capabilities` (DesignUnitEditorCapabilities) plus a few presentation props.
 * There is no page-specific or component-specific editor code below — adapters
 * (`VisualPageEditorShell`, `ComponentEditorShell`) only build inputs and pass
 * data. Any new editor feature added here automatically applies to every unit
 * type unless a capability explicitly gates it.
 */

import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { GridPageLayout } from "@/lib/grid-cms/schema";
import type { MediaAssetMap } from "@/lib/media/media-assets";
import type {
  ReusableComponent,
  ReusableComponentMap,
} from "@/lib/content-engine/reusable-component-db-types";
import type { ActiveEntryContext } from "@/components/admin/pages/inspector/bindings/WidgetPropBindingPanel";
import type { DesignUnitCanvasProfile } from "@/lib/grid-cms/design-unit-profiles";
import { GridVisualEditor } from "../GridVisualEditor";
import {
  usePageEditorState,
  type ConfirmMessages,
} from "../usePageEditorState";
import { EditorLeftSidebar } from "./EditorLeftSidebar";
import { EditorRightInspector } from "./EditorRightInspector";
import { EditorSectionsDock } from "./EditorSectionsDock";
import { EditorTopBar } from "./EditorTopBar";
import { DesignUnitEditorShell } from "./DesignUnitEditorShell";
import type {
  DesignUnitEditorCapabilities,
  EditorUnitConfig,
} from "./design-unit-editor-context";
import type {
  TemplateEntryOption,
  TemplatePreviewLoadStatus,
} from "./TemplatePreviewEntrySelector";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

type PageSettingsContext = {
  pageId: string;
  slug: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
};

type TemplatePreviewContext = {
  status: TemplatePreviewLoadStatus;
  entries: TemplateEntryOption[];
  selectedEntryId: string | null;
  onEntryChange: (entryId: string | null) => void;
};

type Props = {
  config: EditorUnitConfig;
  capabilities: DesignUnitEditorCapabilities;
  confirmMessages: ConfirmMessages;

  // Top-bar presentation context.
  title: string;
  status: string;
  backLabel: string;
  /** Component-only meta (category / version). */
  metaLabels?: Array<{ label: string; value: string }>;
  /** Design-unit canvas profile (X7C) — drives editor frame sizing + label. */
  canvasProfile?: DesignUnitCanvasProfile;

  // Layout data.
  initialLayout: GridPageLayout;
  mediaAssets?: MediaAssetMap;
  reusableComponents?: ReusableComponentMap;
  siteLayoutSlots?: {
    header?: ReusableComponent;
    footer?: ReusableComponent;
  };

  // Page-only context, consumed only when the matching capability is enabled.
  pageSettings?: PageSettingsContext;
  templatePreview?: TemplatePreviewContext;
  activeEntryContext?: ActiveEntryContext;
  /** Slug used for the public preview link (page context). */
  previewSlug?: string;
  /** Optional unit-level settings rendered in the inspector by adapters. */
  unitSettingsPanel?: ReactNode;
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function DesignUnitVisualEditor({
  config,
  capabilities,
  confirmMessages,
  title,
  status,
  backLabel,
  metaLabels,
  canvasProfile,
  initialLayout,
  mediaAssets,
  reusableComponents,
  siteLayoutSlots,
  pageSettings,
  templatePreview,
  activeEntryContext,
  previewSlug,
  unitSettingsPanel,
}: Props) {
  const [showPageSettings, setShowPageSettings] = useState(false);

  // Resolved reusable components + media — seeded from the server-resolved props
  // and grown on insert. Both contexts use the SAME pipeline so existing
  // componentInstance widgets render identically (modern frame + live preview).
  const [resolvedReusableComponents, setResolvedReusableComponents] =
    useState<ReusableComponentMap>(reusableComponents ?? {});
  const [resolvedMediaAssets, setResolvedMediaAssets] = useState<MediaAssetMap>(
    mediaAssets ?? {},
  );

  useEffect(() => {
    setResolvedReusableComponents(reusableComponents ?? {});
  }, [reusableComponents]);

  useEffect(() => {
    setResolvedMediaAssets(mediaAssets ?? {});
  }, [mediaAssets]);

  const {
    activeBreakpoint,
    addSection: handleAddSection,
    addWidget: handleAddWidget,
    backToSettings: handleBack,
    copyBreakpointLayout: handleCopyBreakpointLayout,
    deleteSelectedWidget: handleDeleteSelectedWidget,
    duplicateSelectedWidget: handleDuplicateSelectedWidget,
    insertComponentInstance: handleInsertComponentInstance,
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
    updateSelectedWidgetAdvanced: handleWidgetAdvancedChange,
    updateSelectedWidgetProps: handleWidgetPropsChange,
    updateSelectedWidgetStyle: handleWidgetStyleChange,
    zoom,
  } = usePageEditorState({ initialLayout, confirmMessages, unit: config });

  // Resolve a freshly referenced component for live editor preview.
  const resolveInsertedComponent = useCallback(
    async (componentId: string) => {
      const trimmedId = componentId.trim();
      if (!trimmedId || resolvedReusableComponents[trimmedId]) return;
      try {
        const response = await fetch(
          `/admin/components/${encodeURIComponent(trimmedId)}/resolved`,
        );
        const result = (await response.json()) as {
          ok?: boolean;
          component?: ReusableComponent;
          mediaAssets?: MediaAssetMap;
        };
        if (!response.ok || !result.ok || !result.component) return;
        setResolvedReusableComponents((current) => ({
          ...current,
          [result.component!.id]: result.component!,
        }));
        if (result.mediaAssets) {
          setResolvedMediaAssets((current) => ({
            ...current,
            ...result.mediaAssets,
          }));
        }
      } catch {
        // The editor frame will show the unresolved placeholder.
      }
    },
    [resolvedReusableComponents],
  );

  const handleInsertResolvedComponentInstance = useCallback(
    async (componentId: string, componentName: string) => {
      handleInsertComponentInstance(componentId, componentName);
      await resolveInsertedComponent(componentId);
    },
    [handleInsertComponentInstance, resolveInsertedComponent],
  );

  const handleDropComponentIntoSection = useCallback(
    async (componentId: string, componentName: string, sectionId: string) => {
      handleInsertComponentInstance(componentId, componentName, sectionId);
      await resolveInsertedComponent(componentId);
    },
    [handleInsertComponentInstance, resolveInsertedComponent],
  );

  const canInsert = capabilities.canInsertLinkedComponents;

  return (
    <DesignUnitEditorShell
      topBar={
        <EditorTopBar
          kind={config.kind}
          title={title}
          status={status}
          backLabel={backLabel}
          activeBreakpoint={activeBreakpoint}
          zoom={zoom}
          isDirty={isDirty}
          saveStatus={saveStatus}
          onBreakpointChange={setActiveBreakpoint}
          onZoomChange={setZoom}
          onSave={handleSave}
          onBack={handleBack}
          metaLabels={metaLabels}
          slug={capabilities.canPreviewPublic ? previewSlug : undefined}
          publishStatus={capabilities.canPublish ? publishStatus : undefined}
          onPublish={capabilities.canPublish ? handlePublish : undefined}
          showPageSettings={showPageSettings}
          onTogglePageSettings={
            capabilities.canEditPageSettings
              ? () => setShowPageSettings((v) => !v)
              : undefined
          }
          templatePreviewStatus={
            capabilities.canPreviewPublic ? templatePreview?.status : undefined
          }
          templatePreviewEntries={templatePreview?.entries}
          selectedPreviewEntryId={templatePreview?.selectedEntryId ?? null}
          onPreviewEntryChange={templatePreview?.onEntryChange}
        />
      }
      leftSidebar={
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
          onInsertComponent={
            canInsert ? handleInsertResolvedComponentInstance : undefined
          }
          allowComponentInstances={false}
          showLinkedComponents={canInsert}
          allowedWidgetTypes={capabilities.allowedWidgetTypes}
        />
      }
      canvas={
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
          canvasProfile={canvasProfile}
          onAddWidget={handleAddWidget}
          onDropComponent={canInsert ? handleDropComponentIntoSection : undefined}
          mediaAssets={resolvedMediaAssets}
          reusableComponents={resolvedReusableComponents}
          siteLayoutSlots={siteLayoutSlots}
        />
      }
      inspector={
        <EditorRightInspector
          pageId={pageSettings?.pageId ?? ""}
          pageSlug={pageSettings?.slug ?? ""}
          pageTitle={title}
          pageSeoTitle={pageSettings?.seoTitle ?? null}
          pageSeoDescription={pageSettings?.seoDescription ?? null}
          showPageSettings={capabilities.canEditPageSettings && showPageSettings}
          selectedWidgetMatch={selectedWidgetMatch}
          selectedSection={selectedSection}
          selectedSectionIndex={selectedSectionIndex}
          sectionCount={layout.sections.length}
          onWidgetPropsChange={handleWidgetPropsChange}
          onWidgetStyleChange={handleWidgetStyleChange}
          onWidgetAdvancedChange={handleWidgetAdvancedChange}
          onSectionSettingsChange={handleSectionSettingsChange}
          onDuplicateWidget={handleDuplicateSelectedWidget}
          onDeleteWidget={handleDeleteSelectedWidget}
          onRemoveSection={handleRemoveSelectedSection}
          activeEntryContext={activeEntryContext}
          reusableComponents={resolvedReusableComponents}
          unitSettingsPanel={unitSettingsPanel}
        />
      }
      sectionsDock={
        <EditorSectionsDock
          sections={layout.sections}
          selectedSectionId={selectedSectionId}
          onSelectSection={handleSelectSection}
          onAddSection={handleAddSection}
        />
      }
    />
  );
}
