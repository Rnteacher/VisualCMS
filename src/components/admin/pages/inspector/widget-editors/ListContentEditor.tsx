"use client";

import type {
  ListDensity,
  ListKind,
  ListMarkerTone,
  ListWidgetProps,
} from "@/lib/grid-cms/schema";
import {
  LIST_DENSITIES,
  LIST_KINDS,
  LIST_MARKER_TONES,
  MAX_LIST_ITEMS,
  addListItem,
  moveListItem,
  normalizeListProps,
  removeListItem,
  setListOptions,
  updateListItem,
} from "@/lib/grid-cms/list-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const listT = he.admin.pages.detail.structuredEditor.widgetEditor.list;

type Props = {
  props: ListWidgetProps;
  onChange: (next: Partial<ListWidgetProps>) => void;
};

export function ListContentEditor({ props, onChange }: Props) {
  const normalized = normalizeListProps(props);
  const atMaxItems = normalized.items.length >= MAX_LIST_ITEMS;

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{listT.description}</p>

      <div className="grid gap-3 md:grid-cols-3">
        <Field label={listT.kind}>
          <select
            value={normalized.kind}
            onChange={(e) =>
              onChange(
                setListOptions(normalized, {
                  kind: e.target.value as ListKind,
                }),
              )
            }
            className={inputClass}
          >
            {LIST_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {listT.kindOptions[kind]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={listT.density}>
          <select
            value={normalized.density}
            onChange={(e) =>
              onChange(
                setListOptions(normalized, {
                  density: e.target.value as ListDensity,
                }),
              )
            }
            className={inputClass}
          >
            {LIST_DENSITIES.map((density) => (
              <option key={density} value={density}>
                {listT.densityOptions[density]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={listT.markerTone}>
          <select
            value={normalized.markerTone}
            onChange={(e) =>
              onChange(
                setListOptions(normalized, {
                  markerTone: e.target.value as ListMarkerTone,
                }),
              )
            }
            className={inputClass}
          >
            {LIST_MARKER_TONES.map((tone) => (
              <option key={tone} value={tone}>
                {listT.markerToneOptions[tone]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="grid gap-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11.5px] font-semibold text-zinc-600">
            {listT.itemsLabel}
          </p>
          <button
            type="button"
            onClick={() => onChange(addListItem(normalized))}
            disabled={atMaxItems}
            className="rounded border border-indigo-300 bg-white px-2 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {listT.addItem}
          </button>
        </div>

        {normalized.items.length === 0 ? (
          <p className="text-[11px] text-zinc-400">{listT.emptyPlaceholder}</p>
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
                      onClick={() => onChange(moveListItem(normalized, index, -1))}
                      disabled={index === 0}
                      title={listT.moveUp}
                      aria-label={listT.moveUp}
                      className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      ^
                    </button>
                    <button
                      type="button"
                      onClick={() => onChange(moveListItem(normalized, index, 1))}
                      disabled={index === normalized.items.length - 1}
                      title={listT.moveDown}
                      aria-label={listT.moveDown}
                      className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      v
                    </button>
                    <button
                      type="button"
                      onClick={() => onChange(removeListItem(normalized, item.id))}
                      title={listT.removeItem}
                      aria-label={listT.removeItem}
                      className="rounded border border-red-300 bg-white px-2 py-0.5 text-[11px] text-red-600 hover:bg-red-50"
                    >
                      x
                    </button>
                  </div>
                </div>
                <Field label={listT.textLabel}>
                  <input
                    type="text"
                    value={item.text}
                    onChange={(e) =>
                      onChange(updateListItem(normalized, item.id, e.target.value))
                    }
                    className={inputClass}
                  />
                </Field>
              </div>
            ))}
          </div>
        )}
        {atMaxItems ? (
          <p className="text-[11px] text-amber-600">{listT.maxItemsReached}</p>
        ) : null}
      </div>
    </div>
  );
}
