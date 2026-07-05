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
import type {
  AccordionWidgetProps,
  CardsGridWidgetProps,
  CarouselWidgetProps,
  ContainerPanel,
  FrameWidgetProps,
  FormContainerWidgetProps,
  GridPageLayout,
  GridSection,
  TabsWidgetProps,
  WidgetType,
} from "@/lib/grid-cms/schema";
import type { GridDocument } from "@/lib/grid-cms/document-model";
import { findWidgetById, updateWidgetProps } from "@/lib/grid-cms/editor-utils";
import {
  addNestedWidget,
  duplicateNestedWidget,
  getAllowedNestedWidgetTypes,
  normalizeAccordionProps,
  normalizeCarouselProps,
  normalizeFrameProps,
  normalizeTabsProps,
  removeNestedWidget,
  setPanelSection,
  updateNestedWidgetAdvanced,
  updateNestedWidgetProps,
  updateNestedWidgetStyle,
} from "@/lib/grid-cms/container-widgets";
import { normalizeFormContainerProps } from "@/lib/grid-cms/form-v2";
import { normalizeCardsGridProps, updateCardsGridCardSection } from "@/lib/grid-cms/cardsgrid-widgets";
import { resolveUnitDrop } from "@/lib/grid-cms/editor-unit-drop";
import { he } from "@/lib/i18n/he";
import type { MediaAssetMap } from "@/lib/media/media-assets";
import type {
  ReusableComponent,
  ReusableComponentMap,
} from "@/lib/content-engine/reusable-component-db-types";
import type { ActiveEntryContext } from "@/components/admin/pages/inspector/bindings/WidgetPropBindingPanel";
import type { DesignUnitCanvasProfile } from "@/lib/grid-cms/design-unit-profiles";
import { GridVisualEditor } from "../GridVisualEditor";
import { PagesStrip } from "./PagesStrip";
import {
  usePageEditorState,
  type ConfirmMessages,
} from "../usePageEditorState";
import { EditorLeftSidebar } from "./EditorLeftSidebar";
import { EditorRightInspector } from "./EditorRightInspector";
import { TabsNestedCanvas } from "../TabsNestedEditing";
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
  /** M1b: full multi-canvas document to edit (active canvas == initialLayout). */
  initialDocument?: GridDocument;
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
  initialDocument,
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
  // Bumped by the canvas toolbar's "Advanced" action; the inspector watches this
  // counter and switches to its Advanced tab (canvas is primary; inspector opens
  // mainly for Advanced/precise controls).
  const [openAdvancedSignal, setOpenAdvancedSignal] = useState(0);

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
    deleteWidgetById: handleDeleteWidgetById,
    duplicateWidgetById: handleDuplicateWidgetById,
    updateWidgetPropsById: handleUpdateWidgetPropsById,
    updateWidgetStyleById: handleUpdateWidgetStyleById,
    updateWidgetPresetById: handleUpdateWidgetPresetById,
    insertComponentInstance: handleInsertComponentInstance,
    insertSectionsFromPattern: handleInsertSectionsFromPattern,
    isDirty,
    layout,
    publishPage: handlePublish,
    publishStatus,
    undo: handleUndo,
    redo: handleRedo,
    canUndo,
    canRedo,
    removeSelectedSection: handleRemoveSelectedSection,
    saveDraft: handleSave,
    saveStatus,
    saveErrorMessage,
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
    updateSelectedWidgetAnimation: handleWidgetAnimationChange,
    updateSelectedWidgetPreset: handleWidgetPresetChange,
    updateSelectedWidgetProps: handleWidgetPropsChange,
    updateSelectedWidgetStyle: handleWidgetStyleChange,
    zoom,
    // Multi-canvas (M1b)
    canvases,
    activeCanvasIndex,
    flowMode,
    backgroundTransition,
    splitRatio,
    gridDensity,
    switchCanvas,
    addCanvas: handleAddCanvas,
    duplicateActiveCanvas: handleDuplicateCanvas,
    removeCanvas: handleRemoveCanvas,
    moveCanvas: handleMoveCanvas,
    setFlowMode: handleSetFlowMode,
    setBackgroundTransition: handleSetBackgroundTransition,
    setSplitRatio: handleSetSplitRatio,
    setGridDensity: handleSetGridDensity,
    updateActiveCanvasSettings: handleUpdateCanvasSettings,
  } = usePageEditorState({ initialLayout, initialDocument, confirmMessages, unit: config });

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

  // X7N-F: live-resolve a Card source the moment it is picked for a CardsGrid
  // linkedCard slot, so its sealed preview renders without a save + reload.
  // Uses the card-gated resolver route (published, non-archived, category card)
  // and merges into the SAME resolved maps as componentInstance previews — so it
  // never resets selection / active card / breakpoint / dirty state.
  const resolveLinkedCardSource = useCallback(
    async (componentId: string) => {
      const trimmedId = componentId.trim();
      if (!trimmedId || resolvedReusableComponents[trimmedId]) return;
      try {
        const response = await fetch(
          `/admin/components/card-preview-source/${encodeURIComponent(trimmedId)}`,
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
        // The host preview keeps the unresolved-linked-card placeholder.
      }
    },
    [resolvedReusableComponents],
  );

  // X7N-H: create (or convert-into) a Card source for a CardsGrid slot. Posts to
  // the protected create-card-source route (forces category "card", publishes),
  // then live-resolves the new source into the editor preview map. Returns the
  // new component id so the inspector can link the slot to it. `layout` (a local
  // card's sections) is passed for legacy-local → source conversion; omitted for
  // an empty inline create.
  const createCardSource = useCallback(
    async (input?: {
      layout?: GridSection[];
      name?: string;
    }): Promise<{ ok: true; componentId: string } | { ok: false }> => {
      try {
        const response = await fetch("/admin/components/create-card-source", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ layout: input?.layout, name: input?.name }),
        });
        const result = (await response.json()) as {
          ok?: boolean;
          componentId?: string;
        };
        if (!response.ok || !result.ok || !result.componentId) {
          return { ok: false };
        }
        await resolveLinkedCardSource(result.componentId);
        return { ok: true, componentId: result.componentId };
      } catch {
        return { ok: false };
      }
    },
    [resolveLinkedCardSource],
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

  // Phase L1 — Alt-drop a "My Elements" tile = insert an editable LOCAL COPY:
  // resolve the component's source sections, clone them with fresh ids via the
  // pure resolveUnitDrop, and append them (no sealed link). Silent on failure.
  const handleDropComponentCopyIntoSection = useCallback(
    async (componentId: string) => {
      try {
        const response = await fetch(`/admin/components/${componentId}/resolved`);
        const result = (await response.json()) as {
          ok?: boolean;
          component?: { layoutJson?: GridSection[]; category?: string };
        };
        const sections = result?.component?.layoutJson;
        if (!response.ok || !result.ok || !Array.isArray(sections)) return;

        const dropped = resolveUnitDrop(
          {
            mode: "local",
            source: "component",
            category: result.component?.category,
            documentSections: sections,
          },
          // A local copy is not a link, so the recursion graph is irrelevant.
          { hostKind: "page", scope: "top-level", graph: {} },
        );
        if (dropped.ok && dropped.mode === "local") {
          handleInsertSectionsFromPattern(dropped.sections);
        }
      } catch {
        // Best-effort drop — ignore network/parse errors.
      }
    },
    [handleInsertSectionsFromPattern],
  );

  const canInsert = capabilities.canInsertLinkedComponents;

  // -------------------------------------------------------------------------
  // X7L-B/C — focused nested-panel editing scope for Container Widgets
  // (tabs + accordion). Editor-only state; never persisted. When active, the
  // host canvas/sidebar/inspector slots are swapped for the nested editor so
  // only ONE RGL canvas is mounted at a time.
  // -------------------------------------------------------------------------
  type NestedContainerProps =
    | TabsWidgetProps
    | AccordionWidgetProps
    | CardsGridWidgetProps
    | CarouselWidgetProps
    | FrameWidgetProps
    | FormContainerWidgetProps;
  const widgetEditorT = he.admin.pages.detail.structuredEditor.widgetEditor;

  const [nestedEdit, setNestedEdit] = useState<{
    containerWidgetId: string;
    panelId: string;
  } | null>(null);
  const [selectedNestedWidgetId, setSelectedNestedWidgetId] = useState<
    string | null
  >(null);

  const handleEnterNestedPanelEdit = useCallback(
    (containerWidgetId: string, panelId: string) => {
      handleSelectWidget(containerWidgetId);
      setNestedEdit({ containerWidgetId, panelId });
      setSelectedNestedWidgetId(null);
    },
    [handleSelectWidget],
  );

  const handleExitNestedPanelEdit = useCallback(() => {
    setNestedEdit(null);
    setSelectedNestedWidgetId(null);
  }, []);

  const nestedContainerMatch = nestedEdit
    ? findWidgetById(layout, nestedEdit.containerWidgetId)
    : null;
  const nestedContainerType = nestedContainerMatch?.widget.type ?? null;
  const nestedContainerProps: NestedContainerProps | null =
    nestedContainerType === "tabs"
      ? normalizeTabsProps(nestedContainerMatch!.widget.props)
      : nestedContainerType === "accordion"
        ? normalizeAccordionProps(nestedContainerMatch!.widget.props)
        : nestedContainerType === "cardsGrid"
          ? normalizeCardsGridProps(nestedContainerMatch!.widget.props)
          : nestedContainerType === "carousel"
            ? normalizeCarouselProps(nestedContainerMatch!.widget.props)
            : nestedContainerType === "frame"
              ? normalizeFrameProps(nestedContainerMatch!.widget.props)
              : nestedContainerType === "formContainer"
                ? normalizeFormContainerProps(nestedContainerMatch!.widget.props)
                : null;
  const nestedBreadcrumbLabel =
    nestedContainerType === "cardsGrid"
      ? widgetEditorT.cardsGrid.breadcrumb
      : nestedContainerType === "accordion"
      ? widgetEditorT.accordion.breadcrumb
      : nestedContainerType === "carousel"
      ? widgetEditorT.carousel.breadcrumb
      : nestedContainerType === "frame"
      ? widgetEditorT.frame.breadcrumb
      : nestedContainerType === "formContainer"
      ? widgetEditorT.formContainer.breadcrumb
      : widgetEditorT.tabs.breadcrumbTabs;

  // Bail out of nested scope if the container vanished or is no longer a
  // container widget.
  useEffect(() => {
    if (nestedEdit && !nestedContainerProps) {
      setNestedEdit(null);
      setSelectedNestedWidgetId(null);
    }
  }, [nestedEdit, nestedContainerProps]);

  const nestedPanels: ContainerPanel[] =
    nestedContainerType === "cardsGrid" && nestedContainerProps
      ? // Linked cards have no local sections and are edited at their source —
        // only LOCAL cards are nested-editable panels.
        (nestedContainerProps as CardsGridWidgetProps).cards
          .filter((card) => card.mode !== "linkedCard")
          .map((card) => ({
            ...card,
            title: card.title ?? widgetEditorT.cardsGrid.cardTitlePrefix,
          }))
      : ((nestedContainerProps as
          | TabsWidgetProps
          | AccordionWidgetProps
          | CarouselWidgetProps
          | FrameWidgetProps
          | FormContainerWidgetProps
          | null)
          ?.panels ?? []);
  const editingPanel =
    nestedPanels.find((p) => p.id === nestedEdit?.panelId) ??
    nestedPanels[0] ??
    null;
  const editingSection: GridSection | null =
    editingPanel?.sections.at(0) ?? null;
  const selectedNestedWidget =
    editingSection?.widgets.find((w) => w.id === selectedNestedWidgetId) ?? null;

  const writeContainerProps = useCallback(
    (next: NestedContainerProps) => {
      if (!nestedEdit) return;
      handleLayoutChange(
        updateWidgetProps(layout, nestedEdit.containerWidgetId, next),
      );
    },
    [nestedEdit, layout, handleLayoutChange],
  );

  const applyCardsGridNestedChange = useCallback(
    (
      fn: (input: { panels: ContainerPanel[] }) => { panels: ContainerPanel[] },
    ): CardsGridWidgetProps | null => {
      if (nestedContainerType !== "cardsGrid" || !nestedContainerProps) {
        return null;
      }
      const current = nestedContainerProps as CardsGridWidgetProps;
      // Only LOCAL cards are exposed as editable panels. Linked cards pass
      // through untouched so their `mode`/`componentId` are never lost when a
      // sibling local card is edited.
      const localCards = current.cards.filter((card) => card.mode !== "linkedCard");
      const result = fn({
        panels: localCards.map((card) => ({
          ...card,
          title: card.title ?? widgetEditorT.cardsGrid.cardTitlePrefix,
        })),
      });
      const updatedById = new Map(result.panels.map((panel) => [panel.id, panel]));
      return {
        ...current,
        cards: current.cards.map((card) => {
          if (card.mode === "linkedCard") return card;
          const panel = updatedById.get(card.id);
          if (!panel) return card;
          return { ...card, title: panel.title, sections: panel.sections };
        }),
      };
    },
    [nestedContainerProps, nestedContainerType, widgetEditorT.cardsGrid.cardTitlePrefix],
  );

  const inNestedScope = Boolean(
    nestedEdit && nestedContainerProps && editingPanel && editingSection,
  );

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
          saveErrorMessage={saveErrorMessage}
          onBreakpointChange={setActiveBreakpoint}
          onZoomChange={setZoom}
          onSave={handleSave}
          onBack={handleBack}
          onUndo={handleUndo}
          onRedo={handleRedo}
          canUndo={canUndo}
          canRedo={canRedo}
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
        inNestedScope ? (
          // X7L-E: SAME widget palette component, scoped to the nested panel via
          // restricted capabilities (no host tools, no linked components, nested
          // widget types only). Widgets are drag-added onto the nested canvas.
          <EditorLeftSidebar
            sections={layout.sections}
            selectedSectionId={null}
            selectedSectionIndex={-1}
            selectedWidgetId={selectedNestedWidgetId}
            onSelectSection={() => {}}
            onSelectWidget={() => {}}
            onAddSection={() => {}}
            onCopyBreakpointLayout={() => {}}
            onInsertSections={() => {}}
            allowComponentInstances={false}
            showLinkedComponents={false}
            showHostTools={false}
            allowedWidgetTypes={
              getAllowedNestedWidgetTypes(
                nestedContainerType ?? "tabs",
              ) as WidgetType[]
            }
            paletteContextLabel={
              nestedContainerType === "cardsGrid"
                ? widgetEditorT.cardsGrid.nestedPaletteTitle
                : nestedContainerType === "formContainer"
                  ? widgetEditorT.formContainer.paletteTitle
                  : widgetEditorT.containerNested.paletteTitle
            }
            paletteContextHelper={
              nestedContainerType === "cardsGrid"
                ? widgetEditorT.cardsGrid.nestedHelper
                : nestedContainerType === "formContainer"
                  ? widgetEditorT.formContainer.helper
                  : widgetEditorT.containerNested.helper
            }
          />
        ) : (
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
        )
      }
      canvas={
        inNestedScope ? (
          <TabsNestedCanvas
            unitLabel={title}
            breadcrumbLabel={nestedBreadcrumbLabel}
            panels={nestedPanels}
            editingPanelId={editingPanel!.id}
            panelTitle={editingPanel!.title}
            section={editingSection!}
            activeBreakpoint={activeBreakpoint}
            selectedWidgetId={selectedNestedWidgetId}
            onSelectWidget={setSelectedNestedWidgetId}
            onSectionChange={(nextSection) =>
              nestedContainerType === "cardsGrid"
                ? writeContainerProps(
                    updateCardsGridCardSection(
                      nestedContainerProps as CardsGridWidgetProps,
                      editingPanel!.id,
                      nextSection,
                    ),
                  )
                : writeContainerProps(
                    setPanelSection(
                      nestedContainerProps as TabsWidgetProps | AccordionWidgetProps | FormContainerWidgetProps,
                      editingPanel!.id,
                      nextSection,
                    ),
                  )
            }
            onAddWidget={(type) => {
              if (nestedContainerType === "cardsGrid") {
                const next = applyCardsGridNestedChange((input) =>
                  addNestedWidget(
                    input,
                    editingPanel!.id,
                    editingSection!.id,
                    type,
                  ),
                );
                if (next) writeContainerProps(next);
                return;
              }
              writeContainerProps(
                addNestedWidget(
                  nestedContainerProps as TabsWidgetProps | AccordionWidgetProps | FormContainerWidgetProps,
                  editingPanel!.id,
                  editingSection!.id,
                  type,
                  nestedContainerType ?? undefined,
                ),
              );
            }}
            onSelectPanel={(pid) => {
              setNestedEdit({
                containerWidgetId: nestedEdit!.containerWidgetId,
                panelId: pid,
              });
              setSelectedNestedWidgetId(null);
            }}
            onExit={handleExitNestedPanelEdit}
            mediaAssets={resolvedMediaAssets}
          />
        ) : (
          <div className="flex h-full min-h-0 flex-col">
            <div className="min-h-0 flex-1">
              <GridVisualEditor
                initialLayout={initialLayout}
                layout={layout}
                onLayoutChange={handleLayoutChange}
                selectedWidgetId={selectedWidgetId}
                onSelectWidget={handleSelectWidget}
                onDuplicateWidget={handleDuplicateWidgetById}
                onDeleteWidget={handleDeleteWidgetById}
                onUpdateWidgetProps={handleUpdateWidgetPropsById}
                onUpdateWidgetStyle={handleUpdateWidgetStyleById}
                onUpdateWidgetPreset={handleUpdateWidgetPresetById}
                onOpenAdvanced={(widgetId) => {
                  handleSelectWidget(widgetId);
                  setShowPageSettings(false);
                  setOpenAdvancedSignal((n) => n + 1);
                }}
                selectedSectionId={selectedSectionId}
                onSelectSection={handleSelectSection}
                activeBreakpoint={activeBreakpoint}
                zoom={zoom}
                density={config.kind === "page" ? gridDensity : 12}
                variant="canvas"
                canvasProfile={canvasProfile}
                onAddWidget={handleAddWidget}
                onDropComponent={canInsert ? handleDropComponentIntoSection : undefined}
                onDropComponentCopy={
                  canInsert ? handleDropComponentCopyIntoSection : undefined
                }
                mediaAssets={resolvedMediaAssets}
                reusableComponents={resolvedReusableComponents}
                siteLayoutSlots={siteLayoutSlots}
              />
            </div>
            {/* M1b: the canvas-pages strip (pages only). */}
            {config.kind === "page" ? (
              <div className="shrink-0">
                <PagesStrip
                  canvases={canvases}
                  activeIndex={activeCanvasIndex}
                  flowMode={flowMode}
                  backgroundTransition={backgroundTransition}
                  onBackgroundTransition={handleSetBackgroundTransition}
                  splitRatio={splitRatio}
                  onSplitRatio={handleSetSplitRatio}
                  gridDensity={gridDensity}
                  onGridDensity={handleSetGridDensity}
                  onSelect={switchCanvas}
                  onAdd={handleAddCanvas}
                  onDuplicate={handleDuplicateCanvas}
                  onRemove={handleRemoveCanvas}
                  onMove={handleMoveCanvas}
                  onFlowMode={handleSetFlowMode}
                  onSettings={handleUpdateCanvasSettings}
                />
              </div>
            ) : null}
          </div>
        )
      }
      inspector={
        inNestedScope ? (
          // X7L-E: SAME inspector component. The selected nested widget flows
          // through the normal selected-widget chip + Content/Design/Advanced
          // tabs (WidgetPropsEditor); only the change/duplicate/delete callbacks
          // are rewired to operate on the nested panel section. No nested-only
          // inspector shell. Page-settings / section / linked-component context
          // is intentionally inert here (nested scope edits widgets only).
          <EditorRightInspector
            pageId=""
            pageSlug=""
            pageTitle={title}
            pageSeoTitle={null}
            pageSeoDescription={null}
            showPageSettings={false}
            selectedWidgetMatch={
              selectedNestedWidget
                ? { sectionId: editingSection!.id, widget: selectedNestedWidget }
                : null
            }
            selectedSection={null}
            selectedSectionIndex={-1}
            sectionCount={1}
            onWidgetPropsChange={(next) => {
              if (!selectedNestedWidget) return;
              writeContainerProps(
                nestedContainerType === "cardsGrid"
                  ? applyCardsGridNestedChange((input) =>
                      updateNestedWidgetProps(
                        input,
                        editingPanel!.id,
                        selectedNestedWidget.id,
                        next as Record<string, unknown>,
                      ),
                    )!
                  : updateNestedWidgetProps(
                      nestedContainerProps as TabsWidgetProps | AccordionWidgetProps,
                      editingPanel!.id,
                      selectedNestedWidget.id,
                      next as Record<string, unknown>,
                    ),
              );
            }}
            onWidgetStyleChange={(nextStyle) => {
              if (!selectedNestedWidget) return;
              writeContainerProps(
                nestedContainerType === "cardsGrid"
                  ? applyCardsGridNestedChange((input) =>
                      updateNestedWidgetStyle(
                        input,
                        editingPanel!.id,
                        selectedNestedWidget.id,
                        nextStyle,
                      ),
                    )!
                  : updateNestedWidgetStyle(
                      nestedContainerProps as TabsWidgetProps | AccordionWidgetProps,
                      editingPanel!.id,
                      selectedNestedWidget.id,
                      nextStyle,
                    ),
              );
            }}
            onWidgetAdvancedChange={(nextAdvanced) => {
              if (!selectedNestedWidget) return;
              writeContainerProps(
                nestedContainerType === "cardsGrid"
                  ? applyCardsGridNestedChange((input) =>
                      updateNestedWidgetAdvanced(
                        input,
                        editingPanel!.id,
                        selectedNestedWidget.id,
                        nextAdvanced,
                      ),
                    )!
                  : updateNestedWidgetAdvanced(
                      nestedContainerProps as TabsWidgetProps | AccordionWidgetProps,
                      editingPanel!.id,
                      selectedNestedWidget.id,
                      nextAdvanced,
                    ),
              );
            }}
            onSectionSettingsChange={() => {}}
            onDuplicateWidget={() => {
              if (!selectedNestedWidget) return;
              writeContainerProps(
                nestedContainerType === "cardsGrid"
                  ? applyCardsGridNestedChange((input) =>
                      duplicateNestedWidget(
                        input,
                        editingPanel!.id,
                        selectedNestedWidget.id,
                      ),
                    )!
                  : duplicateNestedWidget(
                      nestedContainerProps as TabsWidgetProps | AccordionWidgetProps,
                      editingPanel!.id,
                      selectedNestedWidget.id,
                    ),
              );
            }}
            onDeleteWidget={() => {
              if (!selectedNestedWidget) return;
              writeContainerProps(
                nestedContainerType === "cardsGrid"
                  ? applyCardsGridNestedChange((input) =>
                      removeNestedWidget(
                        input,
                        editingPanel!.id,
                        selectedNestedWidget.id,
                      ),
                    )!
                  : removeNestedWidget(
                      nestedContainerProps as TabsWidgetProps | AccordionWidgetProps,
                      editingPanel!.id,
                      selectedNestedWidget.id,
                    ),
              );
              setSelectedNestedWidgetId(null);
            }}
            onRemoveSection={() => {}}
          />
        ) : (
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
            onWidgetAnimationChange={handleWidgetAnimationChange}
            onWidgetPresetChange={handleWidgetPresetChange}
            onSectionSettingsChange={handleSectionSettingsChange}
            onDuplicateWidget={handleDuplicateSelectedWidget}
            onDeleteWidget={handleDeleteSelectedWidget}
            onRemoveSection={handleRemoveSelectedSection}
            openAdvancedSignal={openAdvancedSignal}
            designCompact
            activeEntryContext={activeEntryContext}
            reusableComponents={resolvedReusableComponents}
            unitSettingsPanel={unitSettingsPanel}
            onEnterNestedPanelEdit={handleEnterNestedPanelEdit}
            onResolveLinkedCardSource={resolveLinkedCardSource}
            onCreateCardSource={createCardSource}
          />
        )
      }
      sectionsDock={
        inNestedScope ? null : (
          <EditorSectionsDock
            sections={layout.sections}
            selectedSectionId={selectedSectionId}
            onSelectSection={handleSelectSection}
            onAddSection={handleAddSection}
          />
        )
      }
    />
  );
}
