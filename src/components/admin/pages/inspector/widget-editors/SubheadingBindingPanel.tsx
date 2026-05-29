"use client";

/**
 * SubheadingBindingPanel — Phase 6N
 *
 * Thin compatibility wrapper around `WidgetPropBindingPanel`.
 *
 * Responsibility: pass hero.subheading-specific configuration and labels to the
 * reusable panel.  No logic, no state, no fetch calls live here.
 *
 * Binding target: hero.subheading → text field.
 *
 * Mirrors `HeadingBindingPanel` (Phase 6L) exactly but for propPath="subheading".
 * Uses the same `ActiveEntryContext` so selecting an entry in either panel
 * mirrors to the other when both are bound to the same content type.
 *
 * Does NOT affect layout dirty state — binding is external to layout JSON.
 * Does NOT implement runtime binding resolution or content entry editing.
 */

import { he } from "@/lib/i18n/he";
import type { ActiveEntryContext } from "../bindings/WidgetPropBindingPanel";
import { WidgetPropBindingPanel } from "../bindings/WidgetPropBindingPanel";

const t = he.admin.pages.detail.fullScreenEditor.contentBinding;

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

type Props = {
  pageId: string;
  widgetId: string;
  /** The current page's slug — used to construct the preview URL. */
  pageSlug?: string;
  /** Optional page-level active entry context. See WidgetPropBindingPanel. */
  activeEntryContext?: ActiveEntryContext;
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function SubheadingBindingPanel({
  pageId,
  widgetId,
  pageSlug,
  activeEntryContext,
}: Props) {
  return (
    <WidgetPropBindingPanel
      pageId={pageId}
      widgetId={widgetId}
      propPath="subheading"
      fieldType="text"
      pageSlug={pageSlug}
      activeEntryContext={activeEntryContext}
      labels={{
        loading: t.loading,
        loadError: t.loadError,
        bound: t.bound,
        literalFallbackHint: t.subheadingLiteralFallbackHint,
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
