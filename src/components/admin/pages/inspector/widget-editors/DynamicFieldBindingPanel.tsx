"use client";

/**
 * DynamicFieldBindingPanel — Phase 6Y
 *
 * Thin compatibility wrapper around `WidgetPropBindingPanel`.
 *
 * Responsibility: pass `dynamicField`-specific configuration and labels to the
 * reusable panel. No logic, no state, no fetch calls live here.
 *
 * Binding target: dynamicField.value → text field (propPath="value").
 *
 * Mirrors the structure of `HeadingBindingPanel`.
 */

import { he } from "@/lib/i18n/he";
import type { ActiveEntryContext } from "../bindings/WidgetPropBindingPanel";
import { WidgetPropBindingPanel } from "../bindings/WidgetPropBindingPanel";

const t = he.admin.pages.detail.fullScreenEditor.contentBinding;

type Props = {
  pageId: string;
  widgetId: string;
  pageSlug?: string;
  activeEntryContext?: ActiveEntryContext;
};

export function DynamicFieldBindingPanel({
  pageId,
  widgetId,
  pageSlug,
  activeEntryContext,
}: Props) {
  return (
    <WidgetPropBindingPanel
      pageId={pageId}
      widgetId={widgetId}
      propPath="value"
      fieldType="text"
      pageSlug={pageSlug}
      activeEntryContext={activeEntryContext}
      labels={{
        loading: t.loading,
        loadError: t.loadError,
        bound: t.bound,
        literalFallbackHint: t.literalFallbackHint,
        removeButton: t.removeButton,
        removeError: t.removeError,
        loadingEntries: t.loadingEntries,
        failedToLoadEntries: t.failedToLoadEntries,
        noEntries: t.noEntries,
        chooseEntry: t.chooseEntry,
        resolvedValue: t.resolvedValue,
        noValueSet: t.noValueSet,
        failedToLoadValue: t.failedToLoadValue,
        editEntry: t.editEntry,
        previewWithEntry: t.previewWithEntry,
        unbound: t.unbound,
        bindButton: t.bindButton,
        noContentTypes: t.noContentTypes,
        chooseContentType: t.chooseContentType,
        chooseField: t.chooseField,
        noCompatibleFields: t.noCompatibleFields,
        saveError: t.saveError,
        bindAction: t.bindAction,
        cancel: t.cancel,
        activeEntryHint: t.activeEntryHint,
      }}
    />
  );
}
