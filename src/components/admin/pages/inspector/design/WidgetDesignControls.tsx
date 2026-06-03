"use client";

/**
 * WidgetDesignControls — Phase X8H
 *
 * The widget-level Design controls shipped in X8D–X8G (text/background color
 * tokens, border radius, shadow, horizontal/text alignment, typography) were
 * rejected by the owner in manual QA: most did not behave meaningfully in the
 * grid editor. Rather than present fake controls, the Design tab now shows an
 * honest "not available yet" placeholder.
 *
 * IMPORTANT — what is intentionally preserved:
 *   - The `DesignStyle` type model is unchanged.
 *   - Existing saved `widget.style` data still renders (the public renderer and
 *     `widget-style.ts` mappings are untouched).
 *   - Section-level Design controls (X8C) remain in `EditorRightInspector`.
 *
 * Usable spacing (numeric px Padding) lives in the Advanced tab
 * (`WidgetAdvancedControls`) and is stored under `widget.style.spacingBox`.
 *
 * All display strings come from he.ts — no Hebrew is hard-coded here.
 */

import { he } from "@/lib/i18n/he";

const t = he.admin.pages.detail.structuredEditor.widgetDesignSettings;

export function WidgetDesignControls() {
  return (
    <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-4 text-center">
      <p className="text-[12.5px] font-semibold text-slate-700">
        {t.unavailableTitle}
      </p>
      <p className="mt-1.5 text-[11.5px] leading-5 text-slate-500">
        {t.unavailableHint}
      </p>
    </div>
  );
}
