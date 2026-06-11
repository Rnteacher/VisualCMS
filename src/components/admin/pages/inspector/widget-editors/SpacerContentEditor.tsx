"use client";

import { he } from "@/lib/i18n/he";

const spacerT = he.admin.pages.detail.structuredEditor.widgetEditor.spacer;

/**
 * Spacer inspector (X7K-Fix).
 *
 * The Spacer has no size selector. Its height is controlled by resizing the
 * widget frame directly in the visual editor (grid rowSpan). The inspector only
 * explains this; it intentionally exposes no `size` prop control.
 */
export function SpacerContentEditor() {
  return (
    <div className="grid gap-2">
      <p className="text-xs leading-5 text-zinc-500">{spacerT.helper}</p>
    </div>
  );
}
