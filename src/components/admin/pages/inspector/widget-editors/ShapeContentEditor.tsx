"use client";

import type { ShapeKind, ShapeTone, ShapeWidgetProps } from "@/lib/grid-cms/schema";
import {
  normalizeShapeProps,
  setShapeOptions,
  SHAPE_KINDS,
  SHAPE_TONES,
} from "@/lib/grid-cms/shape-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const shapeT = he.admin.pages.detail.structuredEditor.widgetEditor.shape;

type Props = {
  props: ShapeWidgetProps;
  onChange: (next: Partial<ShapeWidgetProps>) => void;
};

export function ShapeContentEditor({ props, onChange }: Props) {
  const normalized = normalizeShapeProps(props);

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{shapeT.description}</p>

      <div className="grid gap-3 md:grid-cols-2">
        <Field label={shapeT.kind}>
          <select
            value={normalized.kind}
            onChange={(e) =>
              onChange(
                setShapeOptions(normalized, { kind: e.target.value as ShapeKind }),
              )
            }
            className={inputClass}
          >
            {SHAPE_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {shapeT.kindOptions[kind]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={shapeT.tone}>
          <select
            value={normalized.tone}
            onChange={(e) =>
              onChange(
                setShapeOptions(normalized, { tone: e.target.value as ShapeTone }),
              )
            }
            className={inputClass}
          >
            {SHAPE_TONES.map((tone) => (
              <option key={tone} value={tone}>
                {shapeT.toneOptions[tone]}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field label={`${shapeT.opacity} (${normalized.opacity}%)`}>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={normalized.opacity}
          onChange={(e) =>
            onChange(
              setShapeOptions(normalized, {
                opacity: Number.parseInt(e.target.value, 10),
              }),
            )
          }
          className="w-full accent-indigo-600"
        />
      </Field>
    </div>
  );
}
