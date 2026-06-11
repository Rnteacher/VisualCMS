"use client";

import type { AccordionBehavior, AccordionWidgetProps } from "@/lib/grid-cms/schema";
import {
  ACCORDION_BEHAVIORS,
  addAccordionPanel,
  duplicateAccordionPanel,
  MAX_CONTAINER_PANELS,
  normalizeAccordionProps,
  removeAccordionPanel,
  renameAccordionPanel,
  reorderAccordionPanels,
  setAccordionBehavior,
  setAccordionPanelInitiallyOpen,
} from "@/lib/grid-cms/container-widgets";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const accordionT = he.admin.pages.detail.structuredEditor.widgetEditor.accordion;

type Props = {
  props: AccordionWidgetProps;
  onChange: (next: Partial<AccordionWidgetProps>) => void;
  /** Host container widget id — used to enter the focused nested editor. */
  widgetId: string;
  /** Enters the focused nested-panel editing scope for a panel. */
  onEnterNestedPanelEdit?: (containerWidgetId: string, panelId: string) => void;
};

const behaviorLabel: Record<AccordionBehavior, string> = {
  multiple: accordionT.behaviorMultiple,
  single: accordionT.behaviorSingle,
};

export function AccordionContentEditor({
  props,
  onChange,
  widgetId,
  onEnterNestedPanelEdit,
}: Props) {
  const normalized = normalizeAccordionProps(props);
  const panels = normalized.panels;
  const atMax = panels.length >= MAX_CONTAINER_PANELS;
  const onlyOne = panels.length <= 1;

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{accordionT.description}</p>

      {/* Open behavior */}
      <Field label={accordionT.behaviorLabel}>
        <select
          value={normalized.behavior ?? "multiple"}
          onChange={(e) =>
            onChange(
              setAccordionBehavior(normalized, e.target.value as AccordionBehavior),
            )
          }
          className={inputClass}
        >
          {ACCORDION_BEHAVIORS.map((b) => (
            <option key={b} value={b}>
              {behaviorLabel[b]}
            </option>
          ))}
        </select>
      </Field>

      {/* Panels list */}
      <div className="grid gap-2">
        <p className="text-[11.5px] font-semibold text-zinc-600">
          {accordionT.panelsLabel}
        </p>
        {panels.map((panel, index) => (
          <div
            key={panel.id}
            className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2"
          >
            <Field label={`${accordionT.panelTitleLabel} ${index + 1}`}>
              <input
                type="text"
                value={panel.title}
                onChange={(e) =>
                  onChange(renameAccordionPanel(normalized, panel.id, e.target.value))
                }
                className={inputClass}
              />
            </Field>

            <label className="flex items-center gap-2 text-[11.5px] text-zinc-600">
              <input
                type="checkbox"
                checked={panel.initiallyOpen === true}
                onChange={(e) =>
                  onChange(
                    setAccordionPanelInitiallyOpen(
                      normalized,
                      panel.id,
                      e.target.checked,
                    ),
                  )
                }
              />
              {accordionT.initiallyOpenLabel}
            </label>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => onEnterNestedPanelEdit?.(widgetId, panel.id)}
                className="rounded border border-indigo-300 bg-indigo-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-indigo-500"
              >
                {accordionT.editContent}
              </button>
              <button
                type="button"
                onClick={() => onChange(duplicateAccordionPanel(normalized, panel.id))}
                disabled={atMax}
                className="rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {accordionT.duplicatePanel}
              </button>
              <button
                type="button"
                onClick={() => onChange(reorderAccordionPanels(normalized, index, index - 1))}
                disabled={index === 0}
                title={accordionT.moveUp}
                aria-label={accordionT.moveUp}
                className="rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => onChange(reorderAccordionPanels(normalized, index, index + 1))}
                disabled={index === panels.length - 1}
                title={accordionT.moveDown}
                aria-label={accordionT.moveDown}
                className="rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() => onChange(removeAccordionPanel(normalized, panel.id))}
                disabled={onlyOne}
                className="rounded border border-red-300 bg-white px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {accordionT.deletePanel}
              </button>
            </div>
          </div>
        ))}
        {onlyOne ? (
          <p className="text-[11px] text-zinc-400">{accordionT.cannotDeleteLast}</p>
        ) : null}
      </div>

      <button
        type="button"
        onClick={() => onChange(addAccordionPanel(normalized))}
        disabled={atMax}
        className="rounded-md border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {accordionT.addPanel}
      </button>
      {atMax ? (
        <p className="text-[11px] text-amber-600">{accordionT.maxPanelsReached}</p>
      ) : null}
    </div>
  );
}
