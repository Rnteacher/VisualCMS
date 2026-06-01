"use client";

/**
 * ComponentInstanceContentEditor — inspector editor for componentInstance widget.
 *
 * Phase X3 scope (MVP):
 *   - Plain text input for `componentId` (UUID of a reusable_components row).
 *   - Optional `label` input for an editor-only display name.
 *   - Read-only note explaining that inner layout is sealed.
 *   - No component picker UI (would require a new protected JSON route — deferred).
 *   - No double-click / source editor navigation (deferred to Phase X4).
 *
 * The componentId can be copied from the DB / admin tools for now.
 * A proper picker will be added in a future phase.
 */

import type { ComponentInstanceWidgetProps } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";

const t =
  he.admin.pages.detail.structuredEditor.widgetEditor.componentInstance;

type Props = {
  props: ComponentInstanceWidgetProps;
  onChange: (next: Partial<ComponentInstanceWidgetProps>) => void;
  resolvedComponentName?: string;
};

export function ComponentInstanceContentEditor({
  props,
  onChange,
  resolvedComponentName,
}: Props) {
  const trimmedComponentId = props.componentId?.trim();

  return (
    <div className="space-y-4 p-3">
      {/* Component ID input */}
      <div>
        <label className="block text-xs font-medium text-neutral-700 mb-1">
          {t.componentIdLabel}
        </label>
        <input
          type="text"
          value={props.componentId ?? ""}
          placeholder={t.componentIdPlaceholder}
          onChange={(e) => onChange({ componentId: e.target.value || undefined })}
          className="w-full rounded border border-neutral-200 bg-white px-2.5 py-1.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-200"
          dir="ltr"
          spellCheck={false}
          autoComplete="off"
        />
      </div>

      {/* Label input */}
      <div>
        <label className="block text-xs font-medium text-neutral-700 mb-1">
          {t.labelInputLabel}
        </label>
        <input
          type="text"
          value={props.label ?? ""}
          onChange={(e) => onChange({ label: e.target.value || undefined })}
          className="w-full rounded border border-neutral-200 bg-white px-2.5 py-1.5 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-200"
          dir="rtl"
        />
      </div>

      {/* Read-only note */}
      <p className="rounded bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800 leading-relaxed">
        {t.readonlyNote}
      </p>

      {/* Missing component note — shown when componentId is set but component
          status cannot be verified here (inspector has no DB access). */}
      {props.componentId && !resolvedComponentName ? (
        <p className="rounded bg-sky-50 border border-sky-200 px-3 py-2 text-xs text-sky-700 leading-relaxed">
          {t.missingNote}
        </p>
      ) : null}

      {resolvedComponentName ? (
        <p className="rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs leading-relaxed text-emerald-800">
          {t.resolvedComponentNameLabel}: {resolvedComponentName}
        </p>
      ) : null}

      {trimmedComponentId ? (
        <a
          href={`/admin/components/${encodeURIComponent(trimmedComponentId)}`}
          target="_blank"
          rel="noreferrer"
          className="block rounded border border-indigo-200 bg-white px-3 py-2 text-center text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-50"
        >
          {t.openComponentEditor}
        </a>
      ) : null}
    </div>
  );
}
