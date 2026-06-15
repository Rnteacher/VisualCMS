"use client";

/**
 * VisualPageEditorShell — page-context adapter (Phase X5.11)
 *
 * This is NOT an editor. It is a thin page-context adapter over the ONE editor
 * component, `DesignUnitVisualEditor`. Its only jobs are:
 *   - load page-only data (template-preview assignment + entries),
 *   - hold the page-level active-entry context for binding panels,
 *   - build the page `EditorUnitConfig` + capabilities + presentation props,
 *   - render `DesignUnitVisualEditor`.
 *
 * It must not assemble the top bar / sidebar / canvas / inspector / dock or own
 * any editor behavior — those belong to `DesignUnitVisualEditor` so the page and
 * component editors are literally the same editor.
 */

import { useCallback, useEffect, useMemo, useState } from "react";
import type { GridPageLayout } from "@/lib/grid-cms/schema";
import type { GridDocument } from "@/lib/grid-cms/document-model";
import type { MediaAssetMap } from "@/lib/media/media-assets";
import type {
  ReusableComponent,
  ReusableComponentMap,
} from "@/lib/content-engine/reusable-component-db-types";
import type { ActiveEntryContext } from "@/components/admin/pages/inspector/bindings/WidgetPropBindingPanel";
import {
  getAllowedWidgetTypes,
  getDesignUnitProfile,
} from "@/lib/grid-cms/design-unit-profiles";
import { he } from "@/lib/i18n/he";
import { DesignUnitVisualEditor } from "./shell/DesignUnitVisualEditor";
import type {
  DesignUnitEditorCapabilities,
  EditorUnitConfig,
} from "./shell/design-unit-editor-context";
import type {
  TemplateEntryOption,
  TemplatePreviewLoadStatus,
} from "./shell/TemplatePreviewEntrySelector";

type Props = {
  pageId: string;
  initialLayout: GridPageLayout;
  /** M1b: the full multi-canvas document to edit (the active canvas == initialLayout). */
  initialDocument?: GridDocument;
  title: string;
  slug: string;
  status: "draft" | "published" | "archived";
  seoTitle?: string | null;
  seoDescription?: string | null;
  mediaAssets?: MediaAssetMap;
  reusableComponents?: ReusableComponentMap;
  siteLayoutSlots?: {
    header?: ReusableComponent;
    footer?: ReusableComponent;
  };
};

const t = he.admin.pages.detail.fullScreenEditor;

export function VisualPageEditorShell({
  pageId,
  initialLayout,
  initialDocument,
  title,
  slug,
  status,
  seoTitle,
  seoDescription,
  mediaAssets,
  reusableComponents,
  siteLayoutSlots,
}: Props) {
  // -------------------------------------------------------------------------
  // Page-level active entry context (Phase 6M) — shared "currently selected
  // entry" per content type so binding panels stay in sync. Page-only data.
  // -------------------------------------------------------------------------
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

  // -------------------------------------------------------------------------
  // Template preview state (Phase 6T) — page-only data load.
  // -------------------------------------------------------------------------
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
        const tplResp = await fetch(`/admin/pages/${pageId}/template`);
        const tplJson = (await tplResp.json()) as {
          ok?: boolean;
          template?: { contentTypeId: string } | null;
          contentTypes?: Array<{ id: string; key: string; label: string }>;
        };
        if (cancelled) return;

        if (!tplResp.ok || !tplJson.ok || !tplJson.template) {
          setTemplatePreviewStatus("none");
          setTemplatePreviewContentTypeKey(null);
          setTemplatePreviewEntries([]);
          return;
        }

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

  const selectedPreviewEntryId: string | null = templatePreviewContentTypeKey
    ? (activeEntryByContentType[templatePreviewContentTypeKey] ?? null)
    : null;

  const handlePreviewEntryChange = useCallback(
    (entryId: string | null) => {
      if (templatePreviewContentTypeKey) {
        setActiveEntryForContentType(templatePreviewContentTypeKey, entryId);
      }
    },
    [templatePreviewContentTypeKey, setActiveEntryForContentType],
  );

  // -------------------------------------------------------------------------
  // Page context config + capabilities.
  // -------------------------------------------------------------------------
  const config: EditorUnitConfig = {
    kind: "page",
    backHref: `/admin/pages/${pageId}`,
    layoutSaveUrl: `/admin/pages/${pageId}/layout`,
    buildLayoutBody: (nextLayout) => ({ layout: nextLayout }),
    publishUrl: `/admin/pages/${pageId}/publish`,
  };

  // Allowed widgets + linked-component policy come from the page profile (X7B).
  // Behavior is unchanged: the page profile allows the full standard palette and
  // permits linked-component insertion.
  const pageProfile = getDesignUnitProfile("page");
  const capabilities: DesignUnitEditorCapabilities = {
    canPublish: true,
    canPreviewPublic: true,
    canEditPageSettings: true,
    canInsertLinkedComponents: pageProfile.allowLinkedComponentInsertion,
    allowedWidgetTypes: getAllowedWidgetTypes("page"),
  };

  return (
    <DesignUnitVisualEditor
      config={config}
      capabilities={capabilities}
      canvasProfile={pageProfile.canvas}
      confirmMessages={{
        deleteWidget: t.deleteWidgetConfirmation,
        leaveWithoutSaving: t.leaveWithoutSavingConfirmation,
        removeSection: t.removeSectionConfirmation,
        responsiveCopy: t.responsiveTools.copyConfirm,
      }}
      title={title}
      status={status}
      backLabel={t.backToSettings}
      initialLayout={initialLayout}
      initialDocument={initialDocument}
      mediaAssets={mediaAssets}
      reusableComponents={reusableComponents}
      siteLayoutSlots={siteLayoutSlots}
      previewSlug={slug}
      pageSettings={{ pageId, slug, seoTitle, seoDescription }}
      templatePreview={{
        status: templatePreviewStatus,
        entries: templatePreviewEntries,
        selectedEntryId: selectedPreviewEntryId,
        onEntryChange: handlePreviewEntryChange,
      }}
      activeEntryContext={activeEntryContext}
    />
  );
}
