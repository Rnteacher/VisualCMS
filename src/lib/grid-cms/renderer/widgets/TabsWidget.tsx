/**
 * TabsWidget — public renderer for the `tabs` Container Widget (X7L-B).
 *
 * RGL-free. Each panel's nested `sections` are rendered through the SAME public
 * `SectionRenderer` used for top-level sections (canonical CSS Grid), so there
 * is no duplicated layout logic and no editor chrome. The interactive tab strip
 * + selection/keyboard behavior is delegated to the `TabsClient` island, which
 * receives the server-rendered panel content as children (progressive
 * enhancement: all panels are SSR'd and reachable without JS).
 *
 * Defensive: props are normalized first (`normalizeTabsProps`), which repairs
 * malformed/empty panels, strips raw RGL keys, and drops any disallowed nested
 * widget types (including nested tabs) — so this renderer can never recurse and
 * never emits editor-only markup.
 */

import type { MediaAssetMap } from "@/lib/media/media-assets";
import type { TabsWidgetProps } from "@/lib/grid-cms/schema";
import { normalizeTabsProps } from "@/lib/grid-cms/container-widgets";
import { he } from "@/lib/i18n/he";
import { SectionRenderer } from "../SectionRenderer";
import { TabsClient } from "./TabsClient";

export function TabsWidget({
  props,
  mediaAssets,
}: {
  props: TabsWidgetProps;
  mediaAssets?: MediaAssetMap;
}) {
  const normalized = normalizeTabsProps(props);
  const tabsT = he.admin.pages.detail.structuredEditor.widgetEditor.tabs;

  // A stable base id for ARIA tab/panel pairing, derived from the first panel.
  const baseId = `tabs-${normalized.panels[0]?.id ?? "x"}`;

  const tabs = normalized.panels.map((panel) => ({
    id: panel.id,
    title: panel.title,
  }));

  const panelContents = normalized.panels.map((panel) => (
    <div key={panel.id}>
      {panel.sections.map((section) => (
        <SectionRenderer
          key={section.id}
          section={section}
          mediaAssets={mediaAssets}
          // Nested panels never contain componentInstance (normalization drops
          // it), so no reusable-component map is needed.
          reusableComponents={{}}
          depth={1}
        />
      ))}
    </div>
  ));

  return (
    <TabsClient
      tabs={tabs}
      panelContents={panelContents}
      defaultActiveId={normalized.activePanelId ?? tabs[0]?.id ?? ""}
      baseId={baseId}
      ariaLabel={tabsT.tablistAriaLabel}
      rtl
    />
  );
}
