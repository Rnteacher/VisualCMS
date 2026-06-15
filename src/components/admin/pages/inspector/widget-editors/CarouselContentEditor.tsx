"use client";

import type { CarouselWidgetProps } from "@/lib/grid-cms/schema";
import {
  addCarouselSlide,
  CAROUSEL_AUTOPLAY_SECONDS_MAX,
  CAROUSEL_AUTOPLAY_SECONDS_MIN,
  duplicateCarouselSlide,
  MAX_CONTAINER_PANELS,
  normalizeCarouselProps,
  removeCarouselSlide,
  renameCarouselSlide,
  reorderCarouselSlides,
  setCarouselOptions,
} from "@/lib/grid-cms/container-widgets";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const carouselT = he.admin.pages.detail.structuredEditor.widgetEditor.carousel;

type Props = {
  props: CarouselWidgetProps;
  onChange: (next: Partial<CarouselWidgetProps>) => void;
  /** Host container widget id — used to enter the focused nested editor. */
  widgetId: string;
  /** Enters the focused nested-panel editing scope for a slide. */
  onEnterNestedPanelEdit?: (containerWidgetId: string, panelId: string) => void;
};

export function CarouselContentEditor({
  props,
  onChange,
  widgetId,
  onEnterNestedPanelEdit,
}: Props) {
  const normalized = normalizeCarouselProps(props);
  const panels = normalized.panels;
  const atMax = panels.length >= MAX_CONTAINER_PANELS;
  const onlyOne = panels.length <= 1;

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{carouselT.description}</p>

      {/* Playback options */}
      <label className="inline-flex items-center gap-2 text-xs text-zinc-700">
        <input
          type="checkbox"
          checked={normalized.autoplay === true}
          onChange={(e) =>
            onChange(setCarouselOptions(normalized, { autoplay: e.target.checked }))
          }
        />
        {carouselT.autoplayLabel}
      </label>

      {normalized.autoplay ? (
        <Field label={carouselT.autoplaySecondsLabel}>
          <input
            type="number"
            inputMode="numeric"
            dir="ltr"
            min={CAROUSEL_AUTOPLAY_SECONDS_MIN}
            max={CAROUSEL_AUTOPLAY_SECONDS_MAX}
            value={normalized.autoplaySeconds ?? 5}
            onChange={(e) =>
              onChange(
                setCarouselOptions(normalized, {
                  autoplaySeconds: Number.parseInt(e.target.value, 10),
                }),
              )
            }
            className={inputClass}
          />
        </Field>
      ) : null}

      <label className="inline-flex items-center gap-2 text-xs text-zinc-700">
        <input
          type="checkbox"
          checked={normalized.loop !== false}
          onChange={(e) =>
            onChange(setCarouselOptions(normalized, { loop: e.target.checked }))
          }
        />
        {carouselT.loopLabel}
      </label>

      {/* Slides list */}
      <div className="grid gap-2">
        <p className="text-[11.5px] font-semibold text-zinc-600">{carouselT.panelsLabel}</p>
        {panels.map((panel, index) => (
          <div
            key={panel.id}
            className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2"
          >
            <Field label={`${carouselT.panelTitleLabel} ${index + 1}`}>
              <input
                type="text"
                value={panel.title}
                onChange={(e) =>
                  onChange(renameCarouselSlide(normalized, panel.id, e.target.value))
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
                {carouselT.editContent}
              </button>
              <button
                type="button"
                onClick={() => onChange(duplicateCarouselSlide(normalized, panel.id))}
                disabled={atMax}
                className="rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {carouselT.duplicatePanel}
              </button>
              <button
                type="button"
                onClick={() => onChange(reorderCarouselSlides(normalized, index, index - 1))}
                disabled={index === 0}
                title={carouselT.moveUp}
                aria-label={carouselT.moveUp}
                className="rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                ↑
              </button>
              <button
                type="button"
                onClick={() => onChange(reorderCarouselSlides(normalized, index, index + 1))}
                disabled={index === panels.length - 1}
                title={carouselT.moveDown}
                aria-label={carouselT.moveDown}
                className="rounded border border-zinc-300 bg-white px-2 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
              >
                ↓
              </button>
              <button
                type="button"
                onClick={() => onChange(removeCarouselSlide(normalized, panel.id))}
                disabled={onlyOne}
                className="rounded border border-red-300 bg-white px-2 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {carouselT.deletePanel}
              </button>
            </div>
          </div>
        ))}
        {onlyOne ? (
          <p className="text-[11px] text-zinc-400">{carouselT.cannotDeleteLast}</p>
        ) : null}
      </div>

      <button
        type="button"
        onClick={() => onChange(addCarouselSlide(normalized))}
        disabled={atMax}
        className="rounded-md border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {carouselT.addPanel}
      </button>
      {atMax ? (
        <p className="text-[11px] text-amber-600">{carouselT.maxPanelsReached}</p>
      ) : null}
    </div>
  );
}
