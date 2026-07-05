"use client";

/**
 * WidgetDesignControls - Phase X8J.
 *
 * Expanded safe widget styling. All writes stay under `widget.style`; custom
 * values are bounded primitives and normalized before save/render.
 */

import {
  DESIGN_BORDER_STYLE_TOKENS,
  DESIGN_BORDER_WIDTH_MAX,
  DESIGN_BOX_SHADOW_BLUR_MAX,
  DESIGN_BOX_SHADOW_OFFSET_MAX,
  DESIGN_BOX_SHADOW_OFFSET_MIN,
  DESIGN_BOX_SHADOW_SPREAD_MAX,
  DESIGN_BOX_SHADOW_SPREAD_MIN,
  DESIGN_COLOR_TOKENS,
  DESIGN_GRADIENT_TYPES,
  DESIGN_FONT_SIZE_PX_MAX,
  DESIGN_FONT_SIZE_PX_MIN,
  DESIGN_FONT_TOKENS,
  DESIGN_FONT_WEIGHT_MAX,
  DESIGN_FONT_WEIGHT_MIN,
  DESIGN_HORIZONTAL_ALIGN_TOKENS,
  DESIGN_LETTER_SPACING_MAX,
  DESIGN_LETTER_SPACING_MIN,
  DESIGN_LINE_HEIGHT_MAX,
  DESIGN_LINE_HEIGHT_MIN,
  DESIGN_LINE_HEIGHT_TOKENS,
  DESIGN_OPACITY_MAX,
  DESIGN_RADIUS_PX_MAX,
  DESIGN_RADIUS_TOKENS,
  DESIGN_SHADOW_TOKENS,
  DESIGN_TEXT_ALIGN_TOKENS,
  DESIGN_TEXT_SHADOW_BLUR_MAX,
  DESIGN_TEXT_SHADOW_OFFSET_MAX,
  DESIGN_TEXT_SHADOW_OFFSET_MIN,
  DESIGN_TYPOGRAPHY_SIZE_TOKENS,
  normalizeDesignHexColor,
  type DesignBorderStyleToken,
  type DesignColorToken,
  type DesignColorValue,
  type DesignFontToken,
  type DesignGradientType,
  type DesignHorizontalAlignToken,
  type DesignLineHeightToken,
  type DesignRadiusToken,
  type DesignShadowToken,
  type DesignStyle,
  type DesignTextAlignToken,
  type DesignTypographySizeToken,
} from "@/lib/grid-cms/design-style";
import type { WidgetInstance, WidgetType } from "@/lib/grid-cms/schema";
import type { WidgetPartialProps } from "@/lib/grid-cms/editor-utils";
import {
  buildNumberPropPatch,
  buildSelectPropPatch,
  buildTogglePropPatch,
  getWidgetDesignProps,
  readNumberPropValue,
  readSelectPropValue,
  readTogglePropValue,
} from "@/lib/grid-cms/widget-design-props";
import { getWidgetPresets } from "@/lib/grid-cms/widget-presets";
import { he } from "@/lib/i18n/he";

const t = he.admin.pages.detail.structuredEditor.widgetDesignSettings;

const inputClass =
  "w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-[12.5px] text-slate-900 outline-none transition-colors focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400";
const selectClass = inputClass;
const sectionClass = "space-y-2 rounded-lg border border-gray-200 bg-gray-50 p-3";
const labelClass = "text-[11.5px] font-medium text-slate-500";
const miniButtonClass =
  "rounded border border-gray-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-500 hover:bg-gray-100";

const TEXT_STYLE_WIDGET_TYPES = new Set<WidgetType>([
  "heading",
  "text",
  "richText",
  "button",
  "dynamicField",
  "nav",
  "socialLinks",
  "stats",
  "testimonial",
  "featureList",
  "faq",
  "timeline",
  "table",
  "badge",
  "list",
  "anchorMenu",
]);

const BOX_STYLE_WIDGET_TYPES = new Set<WidgetType>([
  "richText",
  "image",
  "gallery",
  "heading",
  "text",
  "button",
  "divider",
  "icon",
  "dynamicField",
  "nav",
  "socialLinks",
  "stats",
  "logoStrip",
  "testimonial",
  "featureList",
  "faq",
  "timeline",
  "table",
  "badge",
  "list",
  "anchorMenu",
  "tabs",
  "accordion",
  "cardsGrid",
  "componentInstance",
  // Phase D — generic wrapper box style (bg/gradient/border/radius/shadow) for the
  // media/interactive widgets that previously exposed NO design controls. The public
  // renderer already wraps every widget uniformly (WidgetRenderer), so box style
  // applies to the wrapper without touching the widget's own markup. Text style is
  // intentionally NOT added here: these widgets paint their own text colours and do
  // not read `--cms-widget-text-color`, so a text control would be a no-op. `spacer`
  // (frame-size-driven) and `form` (superseded by Form v2) stay excluded.
  "video",
  "embed",
  "map",
  "shape",
  "chart",
  "countdown",
  "alert",
  "pricing",
  "listing",
  "progress",
  "rating",
  "imageCompare",
  "flipCard",
  "carousel",
  "frame",
]);

const HORIZONTAL_ALIGN_WIDGET_TYPES = new Set<WidgetType>([
  "button",
  "badge",
  "icon",
  "image",
]);

export type WidgetDesignControlAvailability = {
  colors: boolean;
  text: boolean;
  box: boolean;
  horizontal: boolean;
};

export function getWidgetDesignControlAvailability(
  type: WidgetType,
): WidgetDesignControlAvailability {
  const text = TEXT_STYLE_WIDGET_TYPES.has(type);
  const box = BOX_STYLE_WIDGET_TYPES.has(type);
  const horizontal = HORIZONTAL_ALIGN_WIDGET_TYPES.has(type);
  return {
    colors: text || box,
    text,
    box,
    horizontal,
  };
}

type Props = {
  widget: WidgetInstance;
  onStyleChange: (next: Partial<DesignStyle> | undefined) => void;
  /** Phase W3 — sets the widget's visual preset id (undefined clears it). */
  onPresetChange?: (nextPresetId: string | undefined) => void;
  /**
   * Phase D2: writes a single curated widget-specific *visual* prop (e.g. image
   * fit/ratio, button style, badge tone) back to `widget.props`. Only the
   * allowlisted enum/number/boolean fields in `widget-design-props` are ever
   * written — never arbitrary props. Absent ⇒ the widget-specific group is hidden.
   */
  onPropsChange?: (patch: WidgetPartialProps) => void;
  /**
   * Phase C: when the canvas floating toolbar already offers the common design
   * controls for this widget (top-level widgets), the Design tab drops the exact
   * duplicates (preset, solid colors, text-align, shadow token) and keeps only
   * the advanced/precise controls (gradient, custom shadows, line-height/letter-
   * spacing, block align). Nested widgets have NO design toolbar, so they pass
   * `compact={false}` and keep the full set as their only design surface.
   */
  compact?: boolean;
};

type OptionToken = string;

function emptyToUndefined<T extends Record<string, unknown>>(
  value: T,
): T | undefined {
  for (const key of Object.keys(value)) {
    if (value[key] === undefined) delete value[key];
  }
  return Object.keys(value).length > 0 ? value : undefined;
}

function tokenLabel(map: Record<string, string>, token: OptionToken | ""): string {
  if (token === "") return map.default;
  return map[token] ?? token;
}

function colorToMode(value?: DesignColorValue, legacyToken?: DesignColorToken) {
  if (value?.kind === "custom") return "__custom";
  return value?.kind === "token" ? value.token : legacyToken ?? "";
}

function colorToHex(value?: DesignColorValue): string {
  return value?.kind === "custom" ? value.hex : "#000000";
}

function colorDisplay(value?: DesignColorValue, legacyToken?: DesignColorToken) {
  if (value?.kind === "custom") return value.hex;
  const token = value?.kind === "token" ? value.token : legacyToken;
  return token ? tokenLabel(t.colorOptions, token) : tokenLabel(t.colorOptions, "");
}

function swatchStyle(value?: DesignColorValue, legacyToken?: DesignColorToken) {
  const color =
    value?.kind === "custom"
      ? value.hex
      : `var(--cms-color-${value?.kind === "token" ? value.token : legacyToken ?? "surface"})`;
  return { backgroundColor: color };
}

function clampInt(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function clampFloat(value: number, min: number, max: number, decimals = 2): number {
  const factor = 10 ** decimals;
  return Math.max(min, Math.min(max, Math.round(value * factor) / factor));
}

export function WidgetDesignControls({ widget, onStyleChange, onPresetChange, onPropsChange, compact = false }: Props) {
  const style = widget.style;
  const availability = getWidgetDesignControlAvailability(widget.type);
  const presets = getWidgetPresets(widget.type);
  const presetLabels = he.admin.pages.detail.structuredEditor.widgetPresetLabels;
  // Phase D2 — curated widget-specific visual props (edit widget.props via the
  // allowlist). Shown even in compact mode: they are NOT duplicated by the toolbar.
  const designProps = onPropsChange ? getWidgetDesignProps(widget.type) : [];

  if (!availability.colors && !availability.box && !availability.horizontal && designProps.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3 text-center">
        <p className="text-[12.5px] font-semibold text-slate-700">
          {t.unavailableTitle}
        </p>
      </div>
    );
  }

  function commitBackgroundPatch(
    next: Partial<NonNullable<DesignStyle["background"]>>,
  ) {
    onStyleChange({
      background: emptyToUndefined({ ...(style?.background ?? {}), ...next }),
    });
  }

  function commitBackground(color: DesignColorValue | undefined) {
    // Preserve any gradient; replacing the solid color must not drop it.
    commitBackgroundPatch({ color, colorToken: undefined });
  }

  const gradient = style?.background?.gradient;

  function handleToggleGradient(on: boolean) {
    commitBackgroundPatch({
      gradient: on
        ? {
            type: "linear",
            angle: 135,
            stops: [
              { color: { kind: "custom", hex: "#6366f1" } },
              { color: { kind: "custom", hex: "#a855f7" } },
            ],
          }
        : undefined,
    });
  }

  function handleGradientAngle(raw: string) {
    if (!gradient) return;
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed)) return;
    const angle = Math.max(0, Math.min(360, parsed));
    commitBackgroundPatch({ gradient: { ...gradient, angle } });
  }

  // B1 — gradient geometry: linear (angle) or radial (centred). The model/emitter
  // already support both; this exposes it in the widget UI.
  function handleGradientType(value: string) {
    if (!gradient) return;
    const type: DesignGradientType = value === "radial" ? "radial" : "linear";
    commitBackgroundPatch({ gradient: { ...gradient, type } });
  }

  function handleGradientStopColor(
    index: number,
    color: DesignColorValue | undefined,
  ) {
    if (!gradient || !color) return;
    const stops = gradient.stops.map((s, i) =>
      i === index ? { ...s, color } : s,
    );
    commitBackgroundPatch({ gradient: { ...gradient, stops } });
  }

  // B1 — optional per-stop position (0–100%). An empty value clears it, reverting
  // that stop to the browser's even distribution. The model/emitter already
  // support `stop.position`; this exposes it.
  function handleGradientStopPosition(index: number, raw: string) {
    if (!gradient) return;
    const stops = gradient.stops.map((s, i) => {
      if (i !== index) return s;
      const trimmed = raw.trim();
      if (trimmed === "") {
        const { position: _omit, ...rest } = s;
        return rest;
      }
      const parsed = Number.parseInt(trimmed, 10);
      if (!Number.isFinite(parsed)) return s;
      return { ...s, position: Math.max(0, Math.min(100, parsed)) };
    });
    commitBackgroundPatch({ gradient: { ...gradient, stops } });
  }

  // B1 — optional 3rd (middle) stop, inserted between start and end. The model
  // already supports up to 3 stops; this exposes it in the UI.
  function handleToggleMiddleStop(on: boolean) {
    if (!gradient) return;
    const start = gradient.stops[0];
    const end = gradient.stops[gradient.stops.length - 1];
    if (!start || !end) return;
    const stops = on
      ? [start, { color: { kind: "custom" as const, hex: "#ec4899" } }, end]
      : [start, end];
    commitBackgroundPatch({ gradient: { ...gradient, stops } });
  }

  function commitTextColor(colorValue: DesignColorValue | undefined) {
    const color = emptyToUndefined({
      ...(style?.color ?? {}),
      text: colorValue,
      textToken: undefined,
    });
    onStyleChange({ color });
  }

  function commitBorder(nextBorder: NonNullable<DesignStyle["border"]> | undefined) {
    onStyleChange({ border: nextBorder });
  }

  function patchBorder(next: Partial<NonNullable<DesignStyle["border"]>>) {
    commitBorder(emptyToUndefined({ ...(style?.border ?? {}), ...next }));
  }

  function patchTypography(next: Partial<NonNullable<DesignStyle["typography"]>>) {
    const typography = emptyToUndefined({ ...(style?.typography ?? {}), ...next });
    onStyleChange({ typography });
  }

  function commitShadowToken(raw: string) {
    const token = raw as DesignShadowToken | "";
    onStyleChange({ shadow: token || undefined });
  }

  function patchBoxShadow(next: Partial<Exclude<DesignStyle["shadow"], string>>) {
    const current = typeof style?.shadow === "object" ? style.shadow : {};
    onStyleChange({ shadow: emptyToUndefined({ ...current, ...next }) });
  }

  function patchTextShadow(next: Partial<NonNullable<DesignStyle["textShadow"]>>) {
    onStyleChange({
      textShadow: emptyToUndefined({ ...(style?.textShadow ?? {}), ...next }),
    });
  }

  function commitHorizontal(raw: string) {
    const token = raw as DesignHorizontalAlignToken | "";
    const alignment = emptyToUndefined({
      ...(style?.alignment ?? {}),
      horizontal: token || undefined,
    });
    onStyleChange({ alignment });
  }

  const customShadow = typeof style?.shadow === "object" ? style.shadow : undefined;

  return (
    <div className="space-y-3">
      {compact ? (
        <p className="rounded-md border border-indigo-100 bg-indigo-50/60 px-3 py-2 text-[11px] leading-5 text-indigo-700">
          {t.toolbarHint}
        </p>
      ) : null}
      {designProps.length > 0 && onPropsChange ? (
        <Group title={t.widgetSpecific.group}>
          <p className="text-[10.5px] leading-4 text-slate-400">{t.widgetSpecific.hint}</p>
          {designProps.map((control) => {
            const props = widget.props as Record<string, unknown>;
            const label =
              t.widgetSpecific.controls[
                control.id as keyof typeof t.widgetSpecific.controls
              ];
            if (control.kind === "select") {
              return (
                <TokenSelect
                  key={control.id}
                  label={label}
                  value={readSelectPropValue(control, props)}
                  tokens={control.options}
                  labels={{
                    default: t.widgetSpecific.default,
                    ...(t.widgetSpecific.options[
                      control.id as keyof typeof t.widgetSpecific.options
                    ] as Record<string, string>),
                  }}
                  onChange={(raw) => {
                    const patch = buildSelectPropPatch(control, raw);
                    if (patch) onPropsChange(patch as WidgetPartialProps);
                  }}
                />
              );
            }
            if (control.kind === "number") {
              return (
                <RangeControl
                  key={control.id}
                  label={label}
                  value={readNumberPropValue(control, props)}
                  min={control.min}
                  max={control.max}
                  step={control.step ?? 1}
                  unit={control.unit}
                  onChange={(v) =>
                    onPropsChange(buildNumberPropPatch(control, v) as WidgetPartialProps)
                  }
                  onClear={() =>
                    onPropsChange(
                      buildNumberPropPatch(control, undefined) as WidgetPartialProps,
                    )
                  }
                />
              );
            }
            return (
              <ToggleControl
                key={control.id}
                label={label}
                checked={readTogglePropValue(control, props)}
                onChange={(checked) =>
                  onPropsChange(buildTogglePropPatch(control, checked) as WidgetPartialProps)
                }
              />
            );
          })}
        </Group>
      ) : null}
      {!compact && presets.length > 0 && onPresetChange ? (
        <Group title={t.presetGroup}>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => onPresetChange(undefined)}
              className={`rounded-md border px-2 py-1 text-[11.5px] font-medium transition-colors ${
                !widget.presetId
                  ? "border-indigo-400 bg-indigo-50 text-indigo-700"
                  : "border-gray-200 bg-white text-slate-600 hover:border-gray-300"
              }`}
            >
              {t.presetNone}
            </button>
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onPresetChange(preset.id)}
                className={`rounded-md border px-2 py-1 text-[11.5px] font-medium transition-colors ${
                  widget.presetId === preset.id
                    ? "border-indigo-400 bg-indigo-50 text-indigo-700"
                    : "border-gray-200 bg-white text-slate-600 hover:border-gray-300"
                }`}
              >
                {presetLabels[preset.labelKey as keyof typeof presetLabels] ?? preset.labelKey}
              </button>
            ))}
          </div>
          <p className="text-[10.5px] leading-4 text-slate-400">{t.presetHint}</p>
        </Group>
      ) : null}
      {availability.colors && (!compact || availability.box) ? (
        <Group title={t.colorsGroup}>
          {availability.box && !compact ? (
            <ColorControl
              label={t.bgColor}
              value={style?.background?.color}
              legacyToken={style?.background?.colorToken}
              onChange={commitBackground}
            />
          ) : null}
          {availability.box ? (
            <div className="space-y-2 rounded-md border border-gray-150 bg-gray-50/60 p-2">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={!!gradient}
                  onChange={(e) => handleToggleGradient(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-gray-300 text-indigo-600 accent-indigo-600"
                />
                <span className="text-[12px] font-medium text-slate-700">
                  {t.gradientEnable}
                </span>
              </label>
              {gradient ? (
                <div className="space-y-2">
                  <label className="flex items-center justify-between gap-2">
                    <span className={labelClass}>{t.gradientType}</span>
                    <select
                      value={gradient.type === "radial" ? "radial" : "linear"}
                      onChange={(e) => handleGradientType(e.target.value)}
                      className="rounded-md border border-gray-200 bg-white px-2 py-1 text-[12px] text-slate-900 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
                    >
                      {DESIGN_GRADIENT_TYPES.map((ty) => (
                        <option key={ty} value={ty}>
                          {t.gradientTypes[ty]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <ColorControl
                    label={t.gradientStartColor}
                    value={gradient.stops[0]?.color}
                    onChange={(c) => handleGradientStopColor(0, c)}
                  />
                  <StopPositionInput
                    label={t.gradientStopPosition}
                    value={gradient.stops[0]?.position}
                    onChange={(raw) => handleGradientStopPosition(0, raw)}
                  />
                  {gradient.stops.length >= 3 ? (
                    <>
                      <ColorControl
                        label={t.gradientMiddleColor}
                        value={gradient.stops[1]?.color}
                        onChange={(c) => handleGradientStopColor(1, c)}
                      />
                      <StopPositionInput
                        label={t.gradientStopPosition}
                        value={gradient.stops[1]?.position}
                        onChange={(raw) => handleGradientStopPosition(1, raw)}
                      />
                    </>
                  ) : null}
                  <ColorControl
                    label={t.gradientEndColor}
                    value={gradient.stops[gradient.stops.length - 1]?.color}
                    onChange={(c) => handleGradientStopColor(gradient.stops.length - 1, c)}
                  />
                  <StopPositionInput
                    label={t.gradientStopPosition}
                    value={gradient.stops[gradient.stops.length - 1]?.position}
                    onChange={(raw) => handleGradientStopPosition(gradient.stops.length - 1, raw)}
                  />
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={gradient.stops.length >= 3}
                      onChange={(e) => handleToggleMiddleStop(e.target.checked)}
                    />
                    <span className={labelClass}>{t.gradientMiddleStop}</span>
                  </label>
                  {gradient.type !== "radial" ? (
                    <label className="flex items-center justify-between gap-2">
                      <span className={labelClass}>{t.gradientAngle}</span>
                      <input
                        type="number"
                        min={0}
                        max={360}
                        step={5}
                        dir="ltr"
                        value={gradient.angle}
                        onChange={(e) => handleGradientAngle(e.target.value)}
                        className="w-20 rounded-md border border-gray-200 bg-white px-2 py-1 text-[12px] text-slate-900 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
                      />
                    </label>
                  ) : null}
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={!!gradient.animated}
                      onChange={(e) =>
                        commitBackgroundPatch({ gradient: { ...gradient, animated: e.target.checked } })
                      }
                    />
                    <span className={labelClass}>{t.gradientAnimated}</span>
                  </label>
                  <p className="text-[10.5px] leading-4 text-slate-400">
                    {t.gradientHint}
                  </p>
                </div>
              ) : null}
            </div>
          ) : null}
          {availability.text && !compact ? (
            <ColorControl
              label={t.textColor}
              value={style?.color?.text}
              legacyToken={style?.color?.textToken}
              onChange={commitTextColor}
            />
          ) : null}
        </Group>
      ) : null}

      {availability.text ? (
        <Group title={t.typographyGroup}>
          <TokenOrCustomSelect
            label={t.fontToken}
            value={style?.typography?.fontFamily ?? style?.typography?.fontToken ?? ""}
            tokens={DESIGN_FONT_TOKENS}
            labels={t.fontTokenOptions}
            customLabel={t.customValue}
            customValue={
              typeof style?.typography?.fontFamily === "object"
                ? style.typography.fontFamily.value
                : ""
            }
            onToken={(token) =>
              patchTypography({
                fontFamily: token ? (token as DesignFontToken) : undefined,
                fontToken: undefined,
              })
            }
            onCustom={(value) =>
              patchTypography({
                fontFamily: value.trim()
                  ? { kind: "custom", value: value.trim() }
                  : undefined,
                fontToken: undefined,
              })
            }
          />
          <TokenOrNumber
            label={t.fontSize}
            value={style?.typography?.fontSize ?? style?.typography?.size ?? ""}
            tokens={DESIGN_TYPOGRAPHY_SIZE_TOKENS}
            labels={t.fontSizeOptions}
            min={DESIGN_FONT_SIZE_PX_MIN}
            max={DESIGN_FONT_SIZE_PX_MAX}
            unit="px"
            onToken={(token) =>
              patchTypography({
                fontSize: token ? (token as DesignTypographySizeToken) : undefined,
                size: undefined,
              })
            }
            onNumber={(px) =>
              patchTypography({
                fontSize: px === undefined ? undefined : { kind: "custom", px },
                size: undefined,
              })
            }
          />
          <RangeControl
            label={t.fontWeight}
            value={typeof style?.typography?.weight === "number" ? style.typography.weight : 400}
            min={DESIGN_FONT_WEIGHT_MIN}
            max={DESIGN_FONT_WEIGHT_MAX}
            step={100}
            onChange={(value) => patchTypography({ weight: value })}
            onClear={() => patchTypography({ weight: undefined })}
          />
          <TokenOrNumber
            label={t.lineHeight}
            value={style?.typography?.lineHeight ?? ""}
            tokens={DESIGN_LINE_HEIGHT_TOKENS}
            labels={t.lineHeightOptions}
            min={DESIGN_LINE_HEIGHT_MIN}
            max={DESIGN_LINE_HEIGHT_MAX}
            step={0.05}
            onToken={(token) =>
              patchTypography({
                lineHeight: token ? (token as DesignLineHeightToken) : undefined,
              })
            }
            onNumber={(value) =>
              patchTypography({
                lineHeight:
                  value === undefined ? undefined : { kind: "custom", value },
              })
            }
          />
          <RangeControl
            label={t.letterSpacing}
            value={style?.typography?.letterSpacing ?? 0}
            min={DESIGN_LETTER_SPACING_MIN}
            max={DESIGN_LETTER_SPACING_MAX}
            step={0.5}
            unit="px"
            onChange={(value) => patchTypography({ letterSpacing: value })}
            onClear={() => patchTypography({ letterSpacing: undefined })}
          />
          {!compact ? (
            <TokenSelect
              label={t.textAlign}
              value={style?.typography?.textAlign ?? ""}
              tokens={DESIGN_TEXT_ALIGN_TOKENS}
              labels={t.textAlignOptions}
              onChange={(raw) =>
                patchTypography({
                  textAlign: (raw as DesignTextAlignToken | "") || undefined,
                })
              }
            />
          ) : null}
        </Group>
      ) : null}

      {availability.box ? (
        <Group title={t.borderGroup}>
          <RangeControl
            label={t.borderWidth}
            value={typeof style?.border?.width === "number" ? style.border.width : 0}
            min={0}
            max={DESIGN_BORDER_WIDTH_MAX}
            step={1}
            unit="px"
            onChange={(value) => patchBorder({ width: value })}
            onClear={() => patchBorder({ width: undefined })}
          />
          <TokenSelect
            label={t.borderStyle}
            value={style?.border?.style ?? ""}
            tokens={DESIGN_BORDER_STYLE_TOKENS}
            labels={t.borderStyleOptions}
            onChange={(raw) =>
              patchBorder({
                style: (raw as DesignBorderStyleToken | "") || undefined,
              })
            }
          />
          <ColorControl
            label={t.borderColor}
            value={style?.border?.color}
            legacyToken={style?.border?.colorToken}
            onChange={(color) =>
              patchBorder({ color, colorToken: undefined })
            }
          />
          <TokenOrNumber
            label={t.radius}
            value={style?.border?.radius ?? ""}
            tokens={DESIGN_RADIUS_TOKENS}
            labels={t.radiusOptions}
            min={0}
            max={DESIGN_RADIUS_PX_MAX}
            unit="px"
            onToken={(token) =>
              patchBorder({ radius: token ? (token as DesignRadiusToken) : undefined })
            }
            onNumber={(radius) => patchBorder({ radius })}
          />
        </Group>
      ) : null}

      {availability.box ? (
        <Group title={t.shadowGroup}>
          {!compact ? (
            <TokenSelect
              label={t.shadow}
              value={typeof style?.shadow === "string" ? style.shadow : ""}
              tokens={DESIGN_SHADOW_TOKENS}
              labels={t.shadowOptions}
              onChange={commitShadowToken}
            />
          ) : null}
          <ToggleControl
            label={t.customBoxShadow}
            checked={customShadow?.enabled === true}
            onChange={(checked) => patchBoxShadow({ enabled: checked })}
          />
          {customShadow?.enabled ? (
            <>
              <RangeControl
                label={t.shadowOffsetX}
                value={customShadow.offsetX ?? 0}
                min={DESIGN_BOX_SHADOW_OFFSET_MIN}
                max={DESIGN_BOX_SHADOW_OFFSET_MAX}
                step={1}
                unit="px"
                onChange={(value) => patchBoxShadow({ offsetX: value })}
              />
              <RangeControl
                label={t.shadowOffsetY}
                value={customShadow.offsetY ?? 8}
                min={DESIGN_BOX_SHADOW_OFFSET_MIN}
                max={DESIGN_BOX_SHADOW_OFFSET_MAX}
                step={1}
                unit="px"
                onChange={(value) => patchBoxShadow({ offsetY: value })}
              />
              <RangeControl
                label={t.shadowBlur}
                value={customShadow.blur ?? 24}
                min={0}
                max={DESIGN_BOX_SHADOW_BLUR_MAX}
                step={1}
                unit="px"
                onChange={(value) => patchBoxShadow({ blur: value })}
              />
              <RangeControl
                label={t.shadowSpread}
                value={customShadow.spread ?? 0}
                min={DESIGN_BOX_SHADOW_SPREAD_MIN}
                max={DESIGN_BOX_SHADOW_SPREAD_MAX}
                step={1}
                unit="px"
                onChange={(value) => patchBoxShadow({ spread: value })}
              />
              <RangeControl
                label={t.shadowOpacity}
                value={customShadow.opacity ?? 25}
                min={0}
                max={DESIGN_OPACITY_MAX}
                step={1}
                unit="%"
                onChange={(value) => patchBoxShadow({ opacity: value })}
              />
              <ColorControl
                label={t.shadowColor}
                value={customShadow.color}
                onChange={(color) => patchBoxShadow({ color })}
              />
            </>
          ) : null}
        </Group>
      ) : null}

      {availability.text ? (
        <Group title={t.textShadowGroup}>
          <ToggleControl
            label={t.textShadow}
            checked={style?.textShadow?.enabled === true}
            onChange={(checked) => patchTextShadow({ enabled: checked })}
          />
          {style?.textShadow?.enabled ? (
            <>
              <RangeControl
                label={t.shadowOffsetX}
                value={style.textShadow.offsetX ?? 0}
                min={DESIGN_TEXT_SHADOW_OFFSET_MIN}
                max={DESIGN_TEXT_SHADOW_OFFSET_MAX}
                step={1}
                unit="px"
                onChange={(value) => patchTextShadow({ offsetX: value })}
              />
              <RangeControl
                label={t.shadowOffsetY}
                value={style.textShadow.offsetY ?? 2}
                min={DESIGN_TEXT_SHADOW_OFFSET_MIN}
                max={DESIGN_TEXT_SHADOW_OFFSET_MAX}
                step={1}
                unit="px"
                onChange={(value) => patchTextShadow({ offsetY: value })}
              />
              <RangeControl
                label={t.shadowBlur}
                value={style.textShadow.blur ?? 6}
                min={0}
                max={DESIGN_TEXT_SHADOW_BLUR_MAX}
                step={1}
                unit="px"
                onChange={(value) => patchTextShadow({ blur: value })}
              />
              <RangeControl
                label={t.shadowOpacity}
                value={style.textShadow.opacity ?? 35}
                min={0}
                max={DESIGN_OPACITY_MAX}
                step={1}
                unit="%"
                onChange={(value) => patchTextShadow({ opacity: value })}
              />
              <ColorControl
                label={t.shadowColor}
                value={style.textShadow.color}
                onChange={(color) => patchTextShadow({ color })}
              />
            </>
          ) : null}
        </Group>
      ) : null}

      {availability.horizontal ? (
        <Group title={t.alignGroup}>
          <TokenSelect
            label={t.horizontalAlign}
            value={style?.alignment?.horizontal ?? ""}
            tokens={DESIGN_HORIZONTAL_ALIGN_TOKENS}
            labels={t.horizontalAlignOptions}
            onChange={commitHorizontal}
          />
        </Group>
      ) : null}
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className={sectionClass}>
      <p className="border-b border-gray-200 pb-1 text-[12px] font-bold text-slate-800">
        {title}
      </p>
      {children}
    </div>
  );
}

function TokenSelect<TToken extends OptionToken>({
  label,
  value,
  tokens,
  labels,
  onChange,
}: {
  label: string;
  value: TToken | "";
  tokens: readonly TToken[];
  labels: Record<string, string>;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className={labelClass}>{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={selectClass}
      >
        <option value="">{tokenLabel(labels, "")}</option>
        {tokens.map((token) => (
          <option key={token} value={token}>
            {tokenLabel(labels, token)}
          </option>
        ))}
      </select>
    </label>
  );
}

function ColorControl({
  label,
  value,
  legacyToken,
  onChange,
}: {
  label: string;
  value?: DesignColorValue;
  legacyToken?: DesignColorToken;
  onChange: (value: DesignColorValue | undefined) => void;
}) {
  const mode = colorToMode(value, legacyToken);
  const hex = colorToHex(value);

  function commitMode(raw: string) {
    if (raw === "") {
      onChange(undefined);
      return;
    }
    if (raw === "__custom") {
      onChange({ kind: "custom", hex });
      return;
    }
    onChange({ kind: "token", token: raw as DesignColorToken });
  }

  function commitHex(raw: string) {
    const normalized = normalizeDesignHexColor(raw);
    if (normalized) onChange({ kind: "custom", hex: normalized });
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className={labelClass}>{label}</span>
        <button type="button" className={miniButtonClass} onClick={() => onChange(undefined)}>
          {t.clear}
        </button>
      </div>
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className="h-5 w-5 shrink-0 rounded-sm border border-gray-200"
          style={swatchStyle(value, legacyToken)}
        />
        <select value={mode} onChange={(event) => commitMode(event.target.value)} className={selectClass}>
          <option value="">{t.colorOptions.default}</option>
          {DESIGN_COLOR_TOKENS.map((token) => (
            <option key={token} value={token}>
              {tokenLabel(t.colorOptions, token)}
            </option>
          ))}
          <option value="__custom">{t.customColor}</option>
        </select>
      </div>
      {mode === "__custom" ? (
        <div className="grid grid-cols-[38px_1fr] gap-2">
          <input
            type="color"
            value={hex}
            onChange={(event) => commitHex(event.target.value)}
            className="h-8 w-full rounded border border-gray-200 bg-white p-0.5"
            aria-label={label}
          />
          <input
            type="text"
            dir="ltr"
            value={hex}
            onChange={(event) => commitHex(event.target.value)}
            className={inputClass}
            spellCheck={false}
          />
        </div>
      ) : null}
      <p className="truncate text-[10.5px] text-slate-400">
        {t.selectedValue}: {colorDisplay(value, legacyToken)}
      </p>
    </div>
  );
}

function TokenOrCustomSelect<TToken extends string>({
  label,
  value,
  tokens,
  labels,
  customLabel,
  customValue,
  onToken,
  onCustom,
}: {
  label: string;
  value: TToken | { kind: "custom"; value: string } | "";
  tokens: readonly TToken[];
  labels: Record<string, string>;
  customLabel: string;
  customValue: string;
  onToken: (token: string) => void;
  onCustom: (value: string) => void;
}) {
  const isCustom = typeof value === "object";
  return (
    <div className="space-y-1.5">
      <label className="flex flex-col gap-1">
        <span className={labelClass}>{label}</span>
        <select
          value={isCustom ? "__custom" : value}
          onChange={(event) => {
            const next = event.target.value;
            if (next === "__custom") onCustom(customValue || "Arial");
            else onToken(next);
          }}
          className={selectClass}
        >
          <option value="">{tokenLabel(labels, "")}</option>
          {tokens.map((token) => (
            <option key={token} value={token}>
              {tokenLabel(labels, token)}
            </option>
          ))}
          <option value="__custom">{customLabel}</option>
        </select>
      </label>
      {isCustom ? (
        <input
          type="text"
          dir="ltr"
          value={customValue}
          onChange={(event) => onCustom(event.target.value)}
          className={inputClass}
          spellCheck={false}
        />
      ) : null}
    </div>
  );
}

function TokenOrNumber<TToken extends string>({
  label,
  value,
  tokens,
  labels,
  min,
  max,
  step = 1,
  unit,
  onToken,
  onNumber,
}: {
  label: string;
  value: TToken | { kind: "custom"; px?: number; value?: number } | number | "";
  tokens: readonly TToken[];
  labels: Record<string, string>;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onToken: (token: string) => void;
  onNumber: (value: number | undefined) => void;
}) {
  const customNumber =
    typeof value === "number"
      ? value
      : typeof value === "object"
        ? value.px ?? value.value ?? min
        : min;
  const mode = typeof value === "object" || typeof value === "number" ? "__custom" : value;
  return (
    <div className="space-y-1.5">
      <label className="flex flex-col gap-1">
        <span className={labelClass}>{label}</span>
        <select
          value={mode}
          onChange={(event) => {
            const next = event.target.value;
            if (next === "__custom") onNumber(customNumber);
            else onToken(next);
          }}
          className={selectClass}
        >
          <option value="">{tokenLabel(labels, "")}</option>
          {tokens.map((token) => (
            <option key={token} value={token}>
              {tokenLabel(labels, token)}
            </option>
          ))}
          <option value="__custom">{t.customValue}</option>
        </select>
      </label>
      {mode === "__custom" ? (
        <RangeControl
          label={t.customValue}
          value={customNumber}
          min={min}
          max={max}
          step={step}
          unit={unit}
          onChange={onNumber}
          onClear={() => onNumber(undefined)}
        />
      ) : null}
    </div>
  );
}

/** A small "position %" input for one gradient stop. Empty ⇒ auto (even). */
function StopPositionInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | undefined;
  onChange: (raw: string) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-2">
      <span className={labelClass}>{label}</span>
      <input
        type="number"
        min={0}
        max={100}
        step={5}
        dir="ltr"
        value={value ?? ""}
        placeholder="auto"
        onChange={(e) => onChange(e.target.value)}
        className="w-20 rounded-md border border-gray-200 bg-white px-2 py-1 text-[12px] text-slate-900 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
      />
    </label>
  );
}

function RangeControl({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
  onClear,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
  onClear?: () => void;
}) {
  function commit(raw: string) {
    const numeric = Number(raw);
    if (!Number.isFinite(numeric)) return;
    const next =
      step >= 1
        ? clampInt(numeric, min, max)
        : clampFloat(numeric, min, max, 2);
    onChange(next);
  }

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <span className={labelClass}>{label}</span>
        <span dir="ltr" className="text-[11px] font-semibold text-slate-500">
          {value}
          {unit}
        </span>
      </div>
      <div className="grid grid-cols-[1fr_62px_auto] items-center gap-2">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => commit(event.target.value)}
          className="w-full accent-indigo-600"
        />
        <input
          type="number"
          dir="ltr"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => commit(event.target.value)}
          className={inputClass}
        />
        {onClear ? (
          <button type="button" className={miniButtonClass} onClick={onClear}>
            {t.clear}
          </button>
        ) : (
          <span />
        )}
      </div>
    </div>
  );
}

function ToggleControl({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-md border border-gray-200 bg-white px-2.5 py-2">
      <span className={labelClass}>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 accent-indigo-600"
      />
    </label>
  );
}
