"use client";

import type {
  MapAspectRatio,
  MapProvider,
  MapWidgetProps,
} from "@/lib/grid-cms/schema";
import {
  MAP_ASPECT_RATIOS,
  MAP_PROVIDERS,
  normalizeMapProps,
  sanitizeMapEmbedUrl,
  setMapField,
} from "@/lib/grid-cms/map-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const mapT = he.admin.pages.detail.structuredEditor.widgetEditor.map;

type Props = {
  props: MapWidgetProps;
  onChange: (next: Partial<MapWidgetProps>) => void;
};

export function MapContentEditor({ props, onChange }: Props) {
  const normalized = normalizeMapProps(props);
  const urlInvalid =
    normalized.embedUrl.trim().length > 0 && sanitizeMapEmbedUrl(normalized.embedUrl) === null;

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{mapT.description}</p>

      <Field label={mapT.provider}>
        <select
          value={normalized.provider}
          onChange={(e) => onChange(setMapField(normalized, { provider: e.target.value as MapProvider }))}
          className={inputClass}
        >
          {MAP_PROVIDERS.map((p) => (
            <option key={p} value={p}>
              {mapT.providerOptions[p]}
            </option>
          ))}
        </select>
      </Field>

      <Field label={mapT.embedUrlLabel}>
        <input
          type="text"
          value={normalized.embedUrl}
          onChange={(e) => onChange(setMapField(normalized, { embedUrl: e.target.value }))}
          className={inputClass}
          dir="ltr"
          placeholder="https://www.google.com/maps/embed?..."
        />
      </Field>
      {urlInvalid ? (
        <p className="text-[10.5px] leading-4 text-amber-600">{mapT.invalidUrlHint}</p>
      ) : null}

      <Field label={mapT.titleLabel}>
        <input
          type="text"
          value={normalized.title}
          onChange={(e) => onChange(setMapField(normalized, { title: e.target.value }))}
          className={inputClass}
        />
      </Field>

      <Field label={mapT.aspectRatio}>
        <select
          value={normalized.aspectRatio}
          onChange={(e) =>
            onChange(setMapField(normalized, { aspectRatio: e.target.value as MapAspectRatio }))
          }
          className={inputClass}
        >
          {MAP_ASPECT_RATIOS.map((r) => (
            <option key={r} value={r}>
              {mapT.aspectRatioOptions[r]}
            </option>
          ))}
        </select>
      </Field>
    </div>
  );
}
