"use client";

import type {
  AnchorMenuLayout,
  AnchorMenuStyle,
  AnchorMenuWidgetProps,
} from "@/lib/grid-cms/schema";
import {
  ANCHOR_MENU_LAYOUTS,
  ANCHOR_MENU_STYLES,
  MAX_ANCHOR_MENU_ITEMS,
  addAnchorMenuItem,
  moveAnchorMenuItem,
  normalizeAnchorMenuProps,
  removeAnchorMenuItem,
  setAnchorMenuOptions,
  updateAnchorMenuItem,
} from "@/lib/grid-cms/anchor-menu-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const anchorMenuT =
  he.admin.pages.detail.structuredEditor.widgetEditor.anchorMenu;

type Props = {
  props: AnchorMenuWidgetProps;
  onChange: (next: Partial<AnchorMenuWidgetProps>) => void;
};

export function AnchorMenuContentEditor({ props, onChange }: Props) {
  const normalized = normalizeAnchorMenuProps(props);
  const atMaxItems = normalized.items.length >= MAX_ANCHOR_MENU_ITEMS;

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">
        {anchorMenuT.description}
      </p>
      <p className="text-[11px] leading-5 text-zinc-400">
        {anchorMenuT.helperText}
      </p>

      <Field label={anchorMenuT.titleLabel}>
        <input
          type="text"
          value={normalized.title ?? ""}
          onChange={(e) =>
            onChange(setAnchorMenuOptions(normalized, { title: e.target.value }))
          }
          className={inputClass}
        />
      </Field>

      <div className="grid gap-3 md:grid-cols-2">
        <Field label={anchorMenuT.layout}>
          <select
            value={normalized.layout}
            onChange={(e) =>
              onChange(
                setAnchorMenuOptions(normalized, {
                  layout: e.target.value as AnchorMenuLayout,
                }),
              )
            }
            className={inputClass}
          >
            {ANCHOR_MENU_LAYOUTS.map((layout) => (
              <option key={layout} value={layout}>
                {anchorMenuT.layoutOptions[layout]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={anchorMenuT.style}>
          <select
            value={normalized.style}
            onChange={(e) =>
              onChange(
                setAnchorMenuOptions(normalized, {
                  style: e.target.value as AnchorMenuStyle,
                }),
              )
            }
            className={inputClass}
          >
            {ANCHOR_MENU_STYLES.map((style) => (
              <option key={style} value={style}>
                {anchorMenuT.styleOptions[style]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11.5px] font-semibold text-zinc-600">
            {anchorMenuT.itemsLabel}
          </p>
          <button
            type="button"
            onClick={() => onChange(addAnchorMenuItem(normalized))}
            disabled={atMaxItems}
            className="rounded border border-indigo-300 bg-white px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {anchorMenuT.addItem}
          </button>
        </div>

        {normalized.items.length === 0 ? (
          <p className="text-[11px] text-zinc-400">
            {anchorMenuT.emptyPlaceholder}
          </p>
        ) : (
          <div className="grid gap-2">
            {normalized.items.map((item, index) => (
              <div
                key={item.id}
                className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-zinc-500">
                    {index + 1}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onChange(moveAnchorMenuItem(normalized, index, -1))
                      }
                      disabled={index === 0}
                      title={anchorMenuT.moveUp}
                      aria-label={anchorMenuT.moveUp}
                      className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      ^
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChange(moveAnchorMenuItem(normalized, index, 1))
                      }
                      disabled={index === normalized.items.length - 1}
                      title={anchorMenuT.moveDown}
                      aria-label={anchorMenuT.moveDown}
                      className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      v
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onChange(removeAnchorMenuItem(normalized, item.id))
                      }
                      title={anchorMenuT.removeItem}
                      aria-label={anchorMenuT.removeItem}
                      className="rounded border border-red-300 bg-white px-2 py-0.5 text-[11px] text-red-600 hover:bg-red-50"
                    >
                      x
                    </button>
                  </div>
                </div>

                <Field label={anchorMenuT.labelLabel}>
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) =>
                      onChange(
                        updateAnchorMenuItem(normalized, item.id, {
                          label: e.target.value,
                        }),
                      )
                    }
                    className={inputClass}
                  />
                </Field>
                <Field label={anchorMenuT.anchorIdLabel}>
                  <input
                    type="text"
                    value={item.anchorId}
                    onChange={(e) =>
                      onChange(
                        updateAnchorMenuItem(normalized, item.id, {
                          anchorId: e.target.value,
                        }),
                      )
                    }
                    placeholder={anchorMenuT.anchorIdPlaceholder}
                    className={inputClass}
                  />
                </Field>
              </div>
            ))}
          </div>
        )}
        {atMaxItems ? (
          <p className="text-[11px] text-amber-600">
            {anchorMenuT.maxItemsReached}
          </p>
        ) : null}
      </div>
    </div>
  );
}
