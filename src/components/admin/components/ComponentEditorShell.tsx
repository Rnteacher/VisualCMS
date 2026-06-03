"use client";

/**
 * ComponentEditorShell — component-context adapter (Phase X5.11)
 *
 * This is NOT an editor. It is a thin component-context adapter over the ONE
 * editor component, `DesignUnitVisualEditor`. Its only jobs are:
 *   - hold the component `version` (refreshed from the save response),
 *   - build the component `EditorUnitConfig` + capabilities + meta,
 *   - render `DesignUnitVisualEditor`.
 *
 * It does not assemble or own any editor chrome/behavior, and it does not
 * special-case componentInstance rendering — the shared editor and shared canvas
 * handle that identically to the page editor. The only differences are
 * context-driven via config + capabilities.
 */

import { useState } from "react";
import type { MediaAssetMap } from "@/lib/media/media-assets";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import type { GridPageLayout } from "@/lib/grid-cms/schema";
import {
  getAllowedWidgetTypes,
  getDesignUnitProfile,
  getReusableComponentDesignUnitKind,
} from "@/lib/grid-cms/design-unit-profiles";
import { he } from "@/lib/i18n/he";
import { HeaderAssignmentPanel } from "@/components/admin/components/HeaderAssignmentPanel";
import { DesignUnitVisualEditor } from "@/components/admin/pages/visual-editor/shell/DesignUnitVisualEditor";
import type {
  DesignUnitEditorCapabilities,
  EditorUnitConfig,
} from "@/components/admin/pages/visual-editor/shell/design-unit-editor-context";

type Props = {
  componentId: string;
  name: string;
  status: string;
  category: string;
  version: number;
  initialLayout: GridPageLayout;
  mediaAssets?: MediaAssetMap;
  reusableComponents?: ReusableComponentMap;
  backHref: string;
  backLabel: string;
};

const t = he.admin.pages.detail.fullScreenEditor;
const componentT = he.admin.components.editor;

export function ComponentEditorShell({
  componentId,
  name,
  status,
  category,
  version: initialVersion,
  initialLayout,
  mediaAssets,
  reusableComponents,
  backHref,
  backLabel,
}: Props) {
  // Version is the only context-specific state; it is refreshed from the save
  // response (no router.refresh, so selection survives — same as page editor).
  const [version, setVersion] = useState(initialVersion);
  const [currentStatus, setCurrentStatus] = useState(status);
  const designUnitKind = getReusableComponentDesignUnitKind(category);
  const isHeader = designUnitKind === "header";

  const config: EditorUnitConfig = {
    kind: designUnitKind,
    backHref,
    layoutSaveUrl: `/admin/components/${componentId}/layout`,
    buildLayoutBody: (nextLayout) => ({ layout: nextLayout.sections }),
    onSaveSuccessJson: (json) => {
      const nextVersion = (json as { component?: { version?: number } })
        .component?.version;
      if (typeof nextVersion === "number") setVersion(nextVersion);
    },
    initialSelectFirstSection: true,
  };

  // Allowed widgets + linked-component policy come from the component profile
  // (X7B). Behavior is unchanged: the standard palette is allowed and nested
  // linked-component insertion stays off (no recursion guard yet).
  const profile = getDesignUnitProfile(designUnitKind);
  const capabilities: DesignUnitEditorCapabilities = {
    canPublish: false,
    canPreviewPublic: false,
    canEditPageSettings: false,
    canInsertLinkedComponents: profile.allowLinkedComponentInsertion,
    allowedWidgetTypes: getAllowedWidgetTypes(designUnitKind),
  };

  return (
    <DesignUnitVisualEditor
      config={config}
      capabilities={capabilities}
      canvasProfile={profile.canvas}
      confirmMessages={{
        deleteWidget: componentT.deleteWidgetConfirmation,
        leaveWithoutSaving: componentT.leaveWithoutSaving,
        removeSection: componentT.removeSectionConfirmation,
        responsiveCopy: t.responsiveTools.copyConfirm,
      }}
      title={name}
      status={currentStatus}
      backLabel={backLabel}
      metaLabels={[
        {
          label: componentT.categoryLabel,
          value: isHeader ? he.admin.designUnits.typeHeader : category,
        },
        ...(isHeader
          ? [
              {
                label: he.admin.designUnits.headerAssignmentMetaLabel,
                value: he.admin.designUnits.headerAssignmentAvailable,
              },
            ]
          : []),
        { label: componentT.versionLabel, value: String(version) },
      ]}
      initialLayout={initialLayout}
      mediaAssets={mediaAssets}
      reusableComponents={reusableComponents}
      unitSettingsPanel={
        isHeader ? (
          <HeaderAssignmentPanel
            componentId={componentId}
            status={currentStatus}
            onStatusChange={setCurrentStatus}
          />
        ) : undefined
      }
    />
  );
}
