/**
 * TabsWidget — public renderer for the `tabs` Container Widget (X7L-B;
 * D1/P2 server-safe).
 *
 * Fully SERVER-RENDERED — no client component. The ARIA tab behavior (selection
 * + keyboard nav) is delegated to the vanilla `runtime/tabs.js` (gated by
 * `computeRuntimeNeeds`), exactly like the other interactive widgets. Active-tab
 * styling is driven by the `[aria-selected="true"]` CSS selector, so the default
 * tab is styled correctly even before the runtime loads.
 *
 * Progressive enhancement / JS-off: ALL panels are rendered visible (stacked),
 * so content is never unreachable; the runtime hides the inactive panels on load.
 *
 * Each panel's nested `sections` render through the SAME public `SectionRenderer`
 * (canonical CSS Grid). Props are normalized first (`normalizeTabsProps`), which
 * repairs malformed panels, strips raw RGL keys, and drops disallowed nested
 * widgets (incl. nested tabs) — so this renderer can never recurse.
 */

import type { MediaAssetMap } from "@/lib/media/media-assets";
import type { TabsWidgetProps } from "@/lib/grid-cms/schema";
import { normalizeTabsProps } from "@/lib/grid-cms/container-widgets";
import { he } from "@/lib/i18n/he";
import { SectionRenderer } from "../SectionRenderer";

export function TabsWidget({
  props,
  mediaAssets,
}: {
  props: TabsWidgetProps;
  mediaAssets?: MediaAssetMap;
}) {
  const normalized = normalizeTabsProps(props);
  const tabsT = he.admin.pages.detail.structuredEditor.widgetEditor.tabs;
  if (normalized.panels.length === 0) return null;

  const baseId = `tabs-${normalized.panels[0]?.id ?? "x"}`;
  const activeId = normalized.panels.some((p) => p.id === normalized.activePanelId)
    ? normalized.activePanelId!
    : normalized.panels[0]!.id;

  return (
    <div data-widget="tabs" data-widget-type="tabs" dir="rtl">
      <div
        role="tablist"
        aria-label={tabsT.tablistAriaLabel}
        data-tabs-tablist
        className="vc-tablist flex flex-wrap gap-1 border-b border-[var(--cms-color-border,#e5e7eb)]"
      >
        {normalized.panels.map((panel) => {
          const selected = panel.id === activeId;
          return (
            <button
              key={panel.id}
              type="button"
              role="tab"
              data-tabs-tab={panel.id}
              id={`${baseId}-tab-${panel.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${panel.id}`}
              tabIndex={selected ? 0 : -1}
              className="vc-tab -mb-px rounded-t-md border-b-2 px-4 py-2 text-sm font-medium transition-colors"
            >
              {panel.title}
            </button>
          );
        })}
      </div>

      {normalized.panels.map((panel) => (
        <div
          key={panel.id}
          role="tabpanel"
          data-tabs-panel={panel.id}
          id={`${baseId}-panel-${panel.id}`}
          aria-labelledby={`${baseId}-tab-${panel.id}`}
          tabIndex={0}
          className="pt-4"
        >
          {panel.sections.map((section) => (
            <SectionRenderer
              key={section.id}
              section={section}
              mediaAssets={mediaAssets}
              // Nested panels never contain componentInstance (normalization drops it).
              reusableComponents={{}}
              depth={1}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
