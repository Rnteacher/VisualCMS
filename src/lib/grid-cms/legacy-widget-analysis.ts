/**
 * legacy-widget-analysis.ts — pure detection of legacy widgets (D7, M5 #16).
 *
 * The legacy monolithic widgets `hero` / `cta` / `cards` are slated for removal
 * in favour of composition (heading + text + button + image / cardsGrid). This
 * module is the NON-DESTRUCTIVE first half: it finds legacy widgets in a layout
 * (including nested container panels / cardsGrid cards) so a dry-run can report
 * the exact blast radius BEFORE anything is rewritten.
 *
 * Pure: no React, no DB, no I/O. The actual conversion + stored-layout rewrite is
 * a separate, owner-confirmed step.
 */

import type { GridSection } from "./schema";

export const LEGACY_WIDGET_TYPES = ["hero", "cta", "cards"] as const;
export type LegacyWidgetType = (typeof LEGACY_WIDGET_TYPES)[number];

const LEGACY_SET: ReadonlySet<string> = new Set(LEGACY_WIDGET_TYPES);

export function isLegacyWidgetType(type: string): type is LegacyWidgetType {
  return LEGACY_SET.has(type);
}

export type LegacyUsage = {
  /** Count per legacy type. */
  byType: Record<LegacyWidgetType, number>;
  /** Total legacy widgets found (incl. nested). */
  total: number;
  /** The legacy widgets' ids (top-level + nested), in encounter order. */
  widgetIds: string[];
};

function emptyUsage(): LegacyUsage {
  return { byType: { hero: 0, cta: 0, cards: 0 }, total: 0, widgetIds: [] };
}

function scanInto(sections: readonly GridSection[] | undefined, acc: LegacyUsage): void {
  if (!Array.isArray(sections)) return;
  for (const section of sections) {
    const widgets = section?.widgets;
    if (!Array.isArray(widgets)) continue;
    for (const widget of widgets) {
      const wt: string = widget.type;
      if (isLegacyWidgetType(wt)) {
        acc.byType[wt] += 1;
        acc.total += 1;
        if (typeof widget.id === "string") acc.widgetIds.push(widget.id);
      }
      // Recurse into nested container panels / cardsGrid cards (each holds sections).
      const props = widget.props as { panels?: unknown; cards?: unknown } | undefined;
      for (const group of [props?.panels, props?.cards]) {
        if (Array.isArray(group)) {
          for (const item of group) {
            const ss = (item as { sections?: unknown })?.sections;
            if (Array.isArray(ss)) scanInto(ss as GridSection[], acc);
          }
        }
      }
    }
  }
}

/** Tally legacy-widget usage across a flat section list (deep). Pure; never throws. */
export function analyzeLegacyWidgets(sections: readonly GridSection[] | undefined): LegacyUsage {
  const acc = emptyUsage();
  scanInto(sections, acc);
  return acc;
}

/** True when a layout contains any legacy widget (top-level or nested). */
export function hasLegacyWidgets(sections: readonly GridSection[] | undefined): boolean {
  return analyzeLegacyWidgets(sections).total > 0;
}

/** Merge several usages into one aggregate (for a multi-unit dry-run report). */
export function mergeLegacyUsage(usages: readonly LegacyUsage[]): LegacyUsage {
  const acc = emptyUsage();
  for (const u of usages) {
    for (const t of LEGACY_WIDGET_TYPES) acc.byType[t] += u.byType[t];
    acc.total += u.total;
    acc.widgetIds.push(...u.widgetIds);
  }
  return acc;
}
