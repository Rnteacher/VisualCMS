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
  type DesignHorizontalAlignToken,
  type DesignLineHeightToken,
  type DesignRadiusToken,
  type DesignShadowToken,
  type DesignStyle,
  type DesignTextAlignToken,
  type DesignTypographySizeToken,
} from "@/lib/grid-cms/design-style";
import type { WidgetInstance, WidgetType } from "@/lib/grid-cms/schema";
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
  "hero",
  "cta",
  "heading",
  "text",
  "richText",
  "button",
  "dynamicField",
  "nav",
  "cards",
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
  "hero",
  "richText",
  "image",
  "gallery",
  "cta",
  "heading",
  "text",
  "button",
  "divider",
  "icon",
  "dynamicField",
  "nav",
  "cards",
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

export function WidgetDesignControls({ widget, onStyleChange }: Props) {
  const style = widget.style;
  const availability = getWidgetDesignControlAvailability(widget.type);

  if (!availability.colors && !availability.box && !availability.horizontal) {
    return (
      <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3 text-center">
        <p className="text-[12.5px] font-semibold text-slate-700">
          {t.unavailableTitle}
        </p>
      </div>
    );
  }

  function commitBackground(color: DesignColorValue | undefined) {
    onStyleChange({ background: color ? { color } : undefined });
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
      {availability.colors ? (
        <Group title={t.colorsGroup}>
          {availability.box ? (
            <ColorControl
              label={t.bgColor}
              value={style?.background?.color}
              legacyToken={style?.background?.colorToken}
              onChange={commitBackground}
            />
          ) : null}
          {availability.text ? (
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
          <TokenSelect
            label={t.shadow}
            value={typeof style?.shadow === "string" ? style.shadow : ""}
            tokens={DESIGN_SHADOW_TOKENS}
            labels={t.shadowOptions}
            onChange={commitShadowToken}
          />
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
