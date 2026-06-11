"use client";

import type { TabsWidgetProps } from "@/lib/grid-cms/schema";
import {
  addTabsPanel,
  duplicateTabsPanel,
  MAX_TABS_PANELS,
  normalizeTabsProps,
  removeTabsPanel,
  renameTabsPanel,
  reorderTabsPanels,
} from "@/lib/grid-cms/container-widgets";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const tabsT = he.admin.pages.detail.structuredEditor.widgetEditor.tabs;

type Props = {
  props: TabsWidgetProps;
  onChange: (next: Partial<TabsWidgetProps>) => void;
  /** Host container widget id — used to enter the focused nested editor. */
  widgetId: string;
  /** Enters the focused nested-panel editing scope for a panel. */
  onEnterNestedPanelEdit?: (containerWidgetId: string, panelId: string) => void;
};

export function TabsContentEditor({
  props,
  onChange,
  widgetId,
  onEnterNestedPanelEdit,
}: Props) {
  const normalized = normalizeTabsProps(props);
  const panels = normalized.panels;
  const atMax = panels.length >= MAX_TABS_PANELS;
  const onlyOne = panels.length <= 1;

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{tabsT.description}</p>

      {/* Active (default-open) panel */}
      <Field label={tabsT.activePanelLabel}>
        <select
          value={normalized.activePanelId ?? panels[0]?.id}
          onChange={(e) => onChange({ ...normalized, activePanelId: e.target.value })}
          className={inputClass}
        >
          {panels.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
      </Field>

      {/* Panels list */}
      <div className="grid gap-2">
        <p className="text-[11.5px] font-semibold text-zinc-600">{tabsT.panelsLabel}</p>
        {panels.map((panel, index) => (
          <div
            key={panel.id}
            className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2"
          >
            <Field label={`${tabsT.panelTitleLabel} ${index + 1}`}>
              <input
                type="text"
                value={panel.title}
                onChange={(e) =>
                  onChange(renameTabsPanel(normalized, panel.id, e.target.value))
                }
                className={inputClass}
              />
            </Field>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => onEnterNestedPanelEdit?.(widgetId, panel.id)}
                className="rounded border border-indigo-300 bg-indigo-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-indigo-500"
              >
                {tabsT.editContent}
              </button>
              <button
                type="button"
                onClick={() => onChange(duplicateTabsPanel(normalized, panel.id))}
                disabled={atMax}
                className="rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {tabsT.duplicatePanel}
              </button>
              <button
                type="button"
                onClick={() => onChange(reorderTabsPanels(normalized, index, index - 1))}
                disabled={index === 0}
                title={tabsT.moveUp}
                aria-label={tabsT.moveUp}
                className="rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => onChange(reorderTabsPanels(normalized, index, index + 1))}
                disabled={index === panels.length - 1}
                title={tabsT.moveDown}
                aria-label={tabsT.moveDown}
                className="rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() => onChange(removeTabsPanel(normalized, panel.id))}
                disabled={onlyOne}
                className="rounded border border-red-300 bg-white px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {tabsT.deletePanel}
              </button>
            </div>
          </div>
        ))}
        {onlyOne ? (
          <p className="text-[11px] text-zinc-400">{tabsT.cannotDeleteLast}</p>
        ) : null}
      </div>

      <button
        type="button"
        onClick={() => onChange(addTabsPanel(normalized))}
        disabled={atMax}
        className="rounded-md border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {tabsT.addPanel}
      </button>
      {atMax ? (
        <p className="text-[11px] text-amber-600">{tabsT.maxPanelsReached}</p>
      ) : null}
    </div>
  );
}
