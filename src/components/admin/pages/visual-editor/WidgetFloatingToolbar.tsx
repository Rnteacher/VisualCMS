"use client";

/**
 * WidgetFloatingToolbar — floating contextual toolbar (Phase C).
 *
 * Icon-first design bar pinned to the top of the selected widget. It surfaces the
 * most common DESIGN actions (preset/skin, text color, background, alignment) as
 * icons that open compact PORTALED popovers, plus the quick actions
 * (edit / advanced / duplicate / delete). Text is limited to tooltips/aria-labels.
 *
 * All writes go through the pure `editor-quick-style` builders → `updateWidgetStyle`
 * (bounded tokens only; no raw CSS/className), so the toolbar and the inspector's
 * Design tab produce identical style. The inspector stays as the fallback + exact
 * numeric / advanced surface.
 *
 * Two hard-won constraints from earlier phases are respected:
 *   • Every button acts on `onPointerDown` (real `click` is lost inside the RGL
 *     grid item — see Phase A).
 *   • Popovers are PORTALED to <body> because the grid item is `overflow-hidden`
 *     and CSS-transformed, which would clip/mis-position an in-item popover.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { he } from "@/lib/i18n/he";
import type { WidgetToolbarAction } from "@/lib/grid-cms/editor-widget-ops";
import type { WidgetInstance } from "@/lib/grid-cms/schema";
import type { WidgetPartialProps } from "@/lib/grid-cms/editor-utils";
import {
  buildNumberPropPatch,
  buildSelectPropPatch,
  buildTogglePropPatch,
  getWidgetDesignProps,
  readNumberPropValue,
  readSelectPropValue,
  readTogglePropValue,
  type DesignPropControl,
} from "@/lib/grid-cms/widget-design-props";
import { getWidgetDesignControlAvailability } from "@/components/admin/pages/inspector/design/WidgetDesignControls";
import { getWidgetPresets } from "@/lib/grid-cms/widget-presets";
import {
  DESIGN_BORDER_STYLE_TOKENS,
  DESIGN_COLOR_TOKENS,
  DESIGN_FONT_TOKENS,
  DESIGN_FONT_WEIGHT_TOKENS,
  DESIGN_RADIUS_TOKENS,
  DESIGN_SHADOW_TOKENS,
  DESIGN_TEXT_ALIGN_TOKENS,
  DESIGN_TYPOGRAPHY_SIZE_TOKENS,
  normalizeDesignHexColor,
  type DesignBorderStyleToken,
  type DesignColorToken,
  type DesignColorValue,
  type DesignFontToken,
  type DesignFontWeightToken,
  type DesignRadiusToken,
  type DesignShadowToken,
  type DesignStyle,
  type DesignTextAlignToken,
  type DesignTypographySizeToken,
} from "@/lib/grid-cms/design-style";
import {
  readBackgroundColorToken,
  readBorderColorToken,
  readBorderStyle,
  readBorderWidth,
  readFontSize,
  readFontToken,
  readFontWeight,
  readRadius,
  readShadow,
  readTextAlign,
  readTextColorToken,
  setQuickBackgroundColor,
  setQuickBorderColor,
  setQuickBorderStyle,
  setQuickBorderWidth,
  setQuickFontSize,
  setQuickFontToken,
  setQuickFontWeight,
  setQuickRadius,
  setQuickShadow,
  setQuickTextAlign,
  setQuickTextColor,
} from "@/lib/grid-cms/editor-quick-style";

const t = he.admin.pages.detail.visualEditor.inlineToolbar;
const ds = he.admin.pages.detail.structuredEditor.widgetDesignSettings;
const presetLabels = he.admin.pages.detail.structuredEditor.widgetPresetLabels;

type Props = {
  widget: WidgetInstance;
  actions: WidgetToolbarAction[];
  onEditText: () => void;
  onAdvanced: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  /** Discrete style/preset writes (bound to this widget by the parent). */
  onStyleChange?: (style: Partial<DesignStyle> | undefined) => void;
  onPresetChange?: (presetId: string | undefined) => void;
  /**
   * Phase D3b — discrete write of a curated widget-specific *visual* prop (same
   * allowlist as the inspector Design tab). Absent ⇒ the widget-specific button
   * is hidden.
   */
  onPropsChange?: (patch: WidgetPartialProps) => void;
};

// pointerdown handler factory (see file header for why pointerdown, not click).
function pd(run: () => void) {
  return (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    run();
  };
}

// ── Icons (baked inline SVG — no icon package) ──────────────────────────────
const iconProps = {
  width: 13, height: 13, viewBox: "0 0 24 24", fill: "none",
  stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const, "aria-hidden": true,
};
const AdvancedIcon = () => (
  <svg {...iconProps}><line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" /><line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" /><line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" /><line x1="1" y1="14" x2="7" y2="14" /><line x1="9" y1="8" x2="15" y2="8" /><line x1="17" y1="16" x2="23" y2="16" /></svg>
);
const EditTextIcon = () => (
  <svg {...iconProps}><path d="M12 20h9" /><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
);
const DuplicateIcon = () => (
  <svg {...iconProps}><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>
);
const DeleteIcon = () => (
  <svg {...iconProps}><path d="M3 6h18" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>
);
const PresetIcon = () => (
  <svg {...iconProps}><path d="m12 3 1.9 4.3L18 9l-4.1 1.7L12 15l-1.9-4.3L6 9l4.1-1.7Z" /><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9Z" /></svg>
);
const TextColorIcon = () => (
  <svg {...iconProps}><path d="M6 16 L10 6 L14 16" /><path d="M7.5 12.5 h5" /><path d="M4 20 h16" strokeWidth={3} stroke="currentColor" /></svg>
);
const BackgroundIcon = () => (
  <svg {...iconProps}><path d="M4 7h16v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" /><path d="M4 7l8-4 8 4" /></svg>
);
const AlignIcon = () => (
  <svg {...iconProps}><line x1="4" y1="6" x2="20" y2="6" /><line x1="7" y1="12" x2="17" y2="12" /><line x1="4" y1="18" x2="20" y2="18" /></svg>
);
const TypographyIcon = () => (
  <svg {...iconProps}><path d="M4 7V5h16v2" /><path d="M9 20h6" /><path d="M12 5v15" /></svg>
);
const BorderIcon = () => (
  <svg {...iconProps}><rect x="4" y="4" width="16" height="16" rx="3" /></svg>
);
const ShadowIcon = () => (
  <svg {...iconProps}><rect x="4" y="4" width="13" height="13" rx="2" /><path d="M20 9v9a2 2 0 0 1-2 2H9" opacity="0.5" /></svg>
);
// Sliders — the widget-specific ("this widget only") visual props (Phase D3b).
const WidgetPropsIcon = () => (
  <svg {...iconProps}><line x1="4" y1="21" x2="4" y2="14" /><line x1="4" y1="10" x2="4" y2="3" /><line x1="12" y1="21" x2="12" y2="12" /><line x1="12" y1="8" x2="12" y2="3" /><line x1="20" y1="21" x2="20" y2="16" /><line x1="20" y1="12" x2="20" y2="3" /><circle cx="4" cy="12" r="1.6" /><circle cx="12" cy="10" r="1.6" /><circle cx="20" cy="14" r="1.6" /></svg>
);

const ACTION_META: Record<WidgetToolbarAction, { label: string; Icon: () => ReactNode; danger?: boolean }> = {
  editText: { label: t.editText, Icon: EditTextIcon },
  advanced: { label: t.advanced, Icon: AdvancedIcon },
  duplicate: { label: t.duplicate, Icon: DuplicateIcon },
  delete: { label: t.delete, Icon: DeleteIcon, danger: true },
};

function swatchBg(token: DesignColorToken): string {
  return `var(--cms-color-${token})`;
}

type PopoverKey =
  | "preset"
  | "typography"
  | "textColor"
  | "align"
  | "background"
  | "border"
  | "shadow"
  | "widgetProps";

export function WidgetFloatingToolbar({
  widget,
  actions,
  onEditText,
  onAdvanced,
  onDuplicate,
  onDelete,
  onStyleChange,
  onPresetChange,
  onPropsChange,
}: Props) {
  const [popover, setPopover] = useState<{ key: PopoverKey; x: number; y: number } | null>(null);
  const popRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!popover) return;
    function onDown(e: PointerEvent) {
      if (popRef.current && !popRef.current.contains(e.target as Node)) setPopover(null);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setPopover(null);
    }
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", () => setPopover(null), true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [popover]);

  const availability = getWidgetDesignControlAvailability(widget.type);
  const presets = getWidgetPresets(widget.type);
  const style = widget.style;

  const canDesign = Boolean(onStyleChange);
  const showPreset = Boolean(onPresetChange) && presets.length > 0;
  const showTypography = canDesign && availability.text;
  const showTextColor = canDesign && availability.text;
  const showAlign = canDesign && availability.text;
  const showBackground = canDesign && availability.box;
  const showBorder = canDesign && availability.box;
  const showShadow = canDesign && availability.box;
  const designProps = onPropsChange ? getWidgetDesignProps(widget.type) : [];
  const showWidgetProps = designProps.length > 0;
  const hasDesignGroup =
    showPreset || showTypography || showTextColor || showAlign || showBackground ||
    showBorder || showShadow || showWidgetProps;

  if (actions.length === 0 && !hasDesignGroup) return null;

  function toggle(key: PopoverKey, e: React.PointerEvent) {
    if (popover?.key === key) {
      setPopover(null);
      return;
    }
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setPopover({ key, x: r.left, y: r.bottom + 6 });
  }

  return (
    <div
      dir="rtl"
      data-widget-toolbar
      data-no-drag
      className="absolute top-1 end-1 z-20 flex items-center gap-0.5 rounded-md border border-zinc-200 bg-white/95 px-1 py-0.5 shadow-md backdrop-blur-sm"
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      {hasDesignGroup ? (
        <>
          {showPreset ? (
            <IconButton label={ds.presetGroup} active={popover?.key === "preset"} onPointerDown={(e) => toggle("preset", e)}>
              <PresetIcon />
            </IconButton>
          ) : null}
          {showTypography ? (
            <IconButton label={ds.typographyGroup} active={popover?.key === "typography"} onPointerDown={(e) => toggle("typography", e)}>
              <TypographyIcon />
            </IconButton>
          ) : null}
          {showTextColor ? (
            <IconButton label={ds.textColor} active={popover?.key === "textColor"} onPointerDown={(e) => toggle("textColor", e)}>
              <TextColorIcon />
            </IconButton>
          ) : null}
          {showAlign ? (
            <IconButton label={ds.textAlign} active={popover?.key === "align"} onPointerDown={(e) => toggle("align", e)}>
              <AlignIcon />
            </IconButton>
          ) : null}
          {showBackground ? (
            <IconButton label={ds.bgColor} active={popover?.key === "background"} onPointerDown={(e) => toggle("background", e)}>
              <BackgroundIcon />
            </IconButton>
          ) : null}
          {showBorder ? (
            <IconButton label={ds.borderGroup} active={popover?.key === "border"} onPointerDown={(e) => toggle("border", e)}>
              <BorderIcon />
            </IconButton>
          ) : null}
          {showShadow ? (
            <IconButton label={ds.shadowGroup} active={popover?.key === "shadow"} onPointerDown={(e) => toggle("shadow", e)}>
              <ShadowIcon />
            </IconButton>
          ) : null}
          {showWidgetProps ? (
            <IconButton label={ds.widgetSpecific.group} active={popover?.key === "widgetProps"} onPointerDown={(e) => toggle("widgetProps", e)}>
              <WidgetPropsIcon />
            </IconButton>
          ) : null}
          {actions.length > 0 ? <div className="mx-0.5 h-4 w-px shrink-0 bg-zinc-200" /> : null}
        </>
      ) : null}

      {actions.map((action) => {
        const m = ACTION_META[action];
        return (
          <button
            key={action}
            type="button"
            title={m.label}
            aria-label={m.label}
            onPointerDown={pd(
              action === "editText" ? onEditText
                : action === "advanced" ? onAdvanced
                : action === "duplicate" ? onDuplicate
                : onDelete,
            )}
            onClick={(e) => e.stopPropagation()}
            className={`flex h-6 w-6 items-center justify-center rounded transition-colors ${
              m.danger
                ? "text-zinc-500 hover:bg-red-50 hover:text-red-600"
                : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800"
            }`}
          >
            <m.Icon />
          </button>
        );
      })}

      {popover
        ? createPortal(
            <div
              ref={popRef}
              dir="rtl"
              data-widget-toolbar-popover
              data-no-drag
              style={{ position: "fixed", top: popover.y, left: popover.x, zIndex: 60 }}
              className="rounded-lg border border-zinc-200 bg-white p-2 shadow-xl"
              onPointerDown={(e) => e.stopPropagation()}
            >
              {popover.key === "preset" ? (
                <PresetPopover
                  currentId={widget.presetId}
                  presets={presets}
                  onPick={(id) => {
                    onPresetChange?.(id);
                    setPopover(null);
                  }}
                />
              ) : popover.key === "typography" ? (
                <TypographyPopover style={style} onChange={(patch) => onStyleChange?.(patch)} />
              ) : popover.key === "textColor" ? (
                <ColorPopover
                  current={readTextColorToken(style)}
                  onPick={(value) => onStyleChange?.(setQuickTextColor(style, value))}
                />
              ) : popover.key === "background" ? (
                <ColorPopover
                  current={readBackgroundColorToken(style)}
                  onPick={(value) => onStyleChange?.(setQuickBackgroundColor(style, value))}
                />
              ) : popover.key === "border" ? (
                <BorderPopover style={style} onChange={(patch) => onStyleChange?.(patch)} />
              ) : popover.key === "shadow" ? (
                <ShadowPopover
                  current={readShadow(style)}
                  onPick={(token) => {
                    onStyleChange?.(setQuickShadow(style, token));
                    setPopover(null);
                  }}
                />
              ) : popover.key === "widgetProps" ? (
                <WidgetPropsPopover
                  widget={widget}
                  controls={designProps}
                  onChange={(patch) => onPropsChange?.(patch as WidgetPartialProps)}
                />
              ) : (
                <AlignPopover
                  current={readTextAlign(style)}
                  onPick={(token) => {
                    onStyleChange?.(setQuickTextAlign(style, token));
                    setPopover(null);
                  }}
                />
              )}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

function IconButton({
  label,
  active,
  onPointerDown,
  children,
}: {
  label: string;
  active: boolean;
  onPointerDown: (e: React.PointerEvent) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onPointerDown(e);
      }}
      onClick={(e) => e.stopPropagation()}
      className={`flex h-6 w-6 items-center justify-center rounded transition-colors ${
        active ? "bg-indigo-50 text-indigo-600" : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800"
      }`}
    >
      {children}
    </button>
  );
}

function PresetPopover({
  currentId,
  presets,
  onPick,
}: {
  currentId?: string;
  presets: ReturnType<typeof getWidgetPresets>;
  onPick: (id: string | undefined) => void;
}) {
  return (
    <div className="flex max-w-[220px] flex-wrap gap-1">
      <PopChip active={!currentId} onPick={() => onPick(undefined)}>
        {ds.presetNone}
      </PopChip>
      {presets.map((p) => (
        <PopChip key={p.id} active={currentId === p.id} onPick={() => onPick(p.id)}>
          {presetLabels[p.labelKey as keyof typeof presetLabels] ?? p.labelKey}
        </PopChip>
      ))}
    </div>
  );
}

function ColorPopover({
  current,
  onPick,
}: {
  current: string;
  onPick: (value: DesignColorValue | undefined) => void;
}) {
  return (
    <div className="w-[188px]">
      <div className="grid grid-cols-6 gap-1.5">
        <button
          type="button"
          title={ds.clear}
          aria-label={ds.clear}
          onPointerDown={pd(() => onPick(undefined))}
          onClick={(e) => e.stopPropagation()}
          className={`flex h-6 w-6 items-center justify-center rounded border text-zinc-400 ${
            current === "" ? "border-indigo-400 ring-1 ring-indigo-300" : "border-zinc-200"
          }`}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M4 4l16 16" /><rect x="3" y="3" width="18" height="18" rx="3" /></svg>
        </button>
        {DESIGN_COLOR_TOKENS.map((token) => (
          <button
            key={token}
            type="button"
            title={ds.colorOptions[token] ?? token}
            aria-label={ds.colorOptions[token] ?? token}
            onPointerDown={pd(() => onPick({ kind: "token", token }))}
            onClick={(e) => e.stopPropagation()}
            className={`h-6 w-6 rounded border ${
              current === token ? "border-indigo-500 ring-1 ring-indigo-300" : "border-zinc-200"
            }`}
            style={{ background: swatchBg(token) }}
          />
        ))}
      </div>
      <label className="mt-2 flex items-center gap-2">
        <input
          type="color"
          aria-label={ds.customColor}
          onChange={(e) => {
            const hex = normalizeDesignHexColor(e.target.value);
            if (hex) onPick({ kind: "custom", hex });
          }}
          className="h-6 w-8 cursor-pointer rounded border border-zinc-200 bg-white p-0.5"
        />
        <span className="text-[11px] text-zinc-500">{ds.customColor}</span>
      </label>
    </div>
  );
}

function AlignPopover({
  current,
  onPick,
}: {
  current: string;
  onPick: (token: DesignTextAlignToken | undefined) => void;
}) {
  const glyph: Record<DesignTextAlignToken, ReactNode> = {
    start: <svg {...iconProps}><line x1="4" y1="6" x2="20" y2="6" /><line x1="4" y1="12" x2="14" y2="12" /><line x1="4" y1="18" x2="18" y2="18" /></svg>,
    center: <svg {...iconProps}><line x1="4" y1="6" x2="20" y2="6" /><line x1="7" y1="12" x2="17" y2="12" /><line x1="5" y1="18" x2="19" y2="18" /></svg>,
    end: <svg {...iconProps}><line x1="4" y1="6" x2="20" y2="6" /><line x1="10" y1="12" x2="20" y2="12" /><line x1="6" y1="18" x2="20" y2="18" /></svg>,
    justify: <svg {...iconProps}><line x1="4" y1="6" x2="20" y2="6" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="18" x2="20" y2="18" /></svg>,
  };
  return (
    <div className="flex gap-1">
      {DESIGN_TEXT_ALIGN_TOKENS.map((token) => (
        <button
          key={token}
          type="button"
          title={ds.textAlignOptions[token] ?? token}
          aria-label={ds.textAlignOptions[token] ?? token}
          aria-pressed={current === token}
          onPointerDown={pd(() => onPick(token as DesignTextAlignToken))}
          onClick={(e) => e.stopPropagation()}
          className={`flex h-7 w-7 items-center justify-center rounded transition-colors ${
            current === token ? "bg-indigo-50 text-indigo-600" : "text-zinc-500 hover:bg-zinc-100"
          }`}
        >
          {glyph[token as DesignTextAlignToken]}
        </button>
      ))}
    </div>
  );
}

function PopChip({
  active,
  onPick,
  title,
  children,
}: {
  active: boolean;
  onPick: () => void;
  title?: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      onPointerDown={pd(onPick)}
      onClick={(e) => e.stopPropagation()}
      className={`rounded-md border px-2 py-1 text-[11.5px] font-medium transition-colors ${
        active ? "border-indigo-400 bg-indigo-50 text-indigo-700" : "border-zinc-200 bg-white text-slate-600 hover:border-zinc-300"
      }`}
    >
      {children}
    </button>
  );
}

function ChipRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="text-[10.5px] font-semibold text-slate-500">{label}</p>
      <div className="flex flex-wrap gap-1">{children}</div>
    </div>
  );
}

function TypographyPopover({
  style,
  onChange,
}: {
  style?: DesignStyle;
  onChange: (patch: Partial<DesignStyle>) => void;
}) {
  const font = readFontToken(style);
  const size = readFontSize(style);
  const weight = readFontWeight(style);
  return (
    <div className="w-[224px] space-y-2.5">
      <ChipRow label={ds.fontToken}>
        <PopChip active={font === ""} onPick={() => onChange(setQuickFontToken(style, undefined))}>
          {ds.fontTokenOptions.default}
        </PopChip>
        {DESIGN_FONT_TOKENS.map((tk) => (
          <PopChip key={tk} active={font === tk} onPick={() => onChange(setQuickFontToken(style, tk as DesignFontToken))}>
            {ds.fontTokenOptions[tk]}
          </PopChip>
        ))}
      </ChipRow>
      <ChipRow label={ds.fontSize}>
        <PopChip active={size === ""} onPick={() => onChange(setQuickFontSize(style, undefined))}>
          {ds.fontSizeOptions.default}
        </PopChip>
        {DESIGN_TYPOGRAPHY_SIZE_TOKENS.map((tk) => (
          <PopChip
            key={tk}
            active={size === tk}
            title={ds.fontSizeOptions[tk]}
            onPick={() => onChange(setQuickFontSize(style, tk as DesignTypographySizeToken))}
          >
            {tk}
          </PopChip>
        ))}
      </ChipRow>
      <ChipRow label={ds.fontWeight}>
        <PopChip active={weight === ""} onPick={() => onChange(setQuickFontWeight(style, undefined))}>
          {ds.fontWeightOptions.default}
        </PopChip>
        {DESIGN_FONT_WEIGHT_TOKENS.map((tk) => (
          <PopChip key={tk} active={weight === tk} onPick={() => onChange(setQuickFontWeight(style, tk as DesignFontWeightToken))}>
            {ds.fontWeightOptions[tk]}
          </PopChip>
        ))}
      </ChipRow>
    </div>
  );
}

function BorderPopover({
  style,
  onChange,
}: {
  style?: DesignStyle;
  onChange: (patch: Partial<DesignStyle>) => void;
}) {
  const radius = readRadius(style);
  const width = readBorderWidth(style);
  const bStyle = readBorderStyle(style);
  const color = readBorderColorToken(style);
  const widths: (number | undefined)[] = [undefined, 1, 2, 4, 8];
  return (
    <div className="w-[224px] space-y-2.5">
      <ChipRow label={ds.radius}>
        <PopChip active={radius === ""} onPick={() => onChange(setQuickRadius(style, undefined))}>
          {ds.radiusOptions.default}
        </PopChip>
        {DESIGN_RADIUS_TOKENS.map((tk) => (
          <PopChip
            key={tk}
            active={radius === tk}
            title={ds.radiusOptions[tk]}
            onPick={() => onChange(setQuickRadius(style, tk as DesignRadiusToken))}
          >
            {tk}
          </PopChip>
        ))}
      </ChipRow>
      <ChipRow label={ds.borderWidth}>
        {widths.map((w) => (
          <PopChip
            key={String(w)}
            active={w === undefined ? width === null : width === w}
            onPick={() => onChange(setQuickBorderWidth(style, w))}
          >
            {w === undefined ? "0" : `${w}px`}
          </PopChip>
        ))}
      </ChipRow>
      <ChipRow label={ds.borderStyle}>
        <PopChip active={bStyle === ""} onPick={() => onChange(setQuickBorderStyle(style, undefined))}>
          {ds.borderStyleOptions.default}
        </PopChip>
        {DESIGN_BORDER_STYLE_TOKENS.map((tk) => (
          <PopChip key={tk} active={bStyle === tk} onPick={() => onChange(setQuickBorderStyle(style, tk as DesignBorderStyleToken))}>
            {ds.borderStyleOptions[tk]}
          </PopChip>
        ))}
      </ChipRow>
      <div className="space-y-1">
        <p className="text-[10.5px] font-semibold text-slate-500">{ds.borderColor}</p>
        <ColorPopover current={color} onPick={(v) => onChange(setQuickBorderColor(style, v))} />
      </div>
    </div>
  );
}

function WidgetPropsPopover({
  widget,
  controls,
  onChange,
}: {
  widget: WidgetInstance;
  controls: readonly DesignPropControl[];
  onChange: (patch: Record<string, unknown>) => void;
}) {
  const props = widget.props as Record<string, unknown>;
  const ws = ds.widgetSpecific;
  return (
    <div className="w-[240px] space-y-2.5">
      {controls.map((control) => {
        const label = ws.controls[control.id as keyof typeof ws.controls];
        if (control.kind === "select") {
          const optLabels = ws.options[
            control.id as keyof typeof ws.options
          ] as Record<string, string>;
          const current = readSelectPropValue(control, props);
          return (
            <ChipRow key={control.id} label={label}>
              <PopChip active={current === ""} onPick={() => onChange({ [control.prop]: undefined })}>
                {ws.default}
              </PopChip>
              {control.options.map((opt) => {
                const patch = buildSelectPropPatch(control, opt);
                return (
                  <PopChip
                    key={opt}
                    active={current === opt}
                    title={optLabels?.[opt] ?? opt}
                    onPick={() => {
                      if (patch) onChange(patch);
                    }}
                  >
                    {optLabels?.[opt] ?? opt}
                  </PopChip>
                );
              })}
            </ChipRow>
          );
        }
        if (control.kind === "number") {
          const value = readNumberPropValue(control, props);
          const step = control.step ?? 1;
          return (
            <div key={control.id} className="space-y-1">
              <p className="text-[10.5px] font-semibold text-slate-500">{label}</p>
              <div className="flex items-center gap-1">
                <PopChip active={false} onPick={() => onChange(buildNumberPropPatch(control, value - step))}>
                  −
                </PopChip>
                <span dir="ltr" className="min-w-[3.5rem] rounded-md border border-zinc-200 px-2 py-1 text-center text-[11.5px] font-semibold text-slate-700">
                  {value}
                  {control.unit ?? ""}
                </span>
                <PopChip active={false} onPick={() => onChange(buildNumberPropPatch(control, value + step))}>
                  +
                </PopChip>
                <PopChip active={false} onPick={() => onChange(buildNumberPropPatch(control, undefined))}>
                  {ds.clear}
                </PopChip>
              </div>
            </div>
          );
        }
        // toggle
        const checked = readTogglePropValue(control, props);
        return (
          <ChipRow key={control.id} label={label}>
            <PopChip active={checked} onPick={() => onChange(buildTogglePropPatch(control, true))}>
              {ws.on}
            </PopChip>
            <PopChip active={!checked} onPick={() => onChange(buildTogglePropPatch(control, false))}>
              {ws.off}
            </PopChip>
          </ChipRow>
        );
      })}
    </div>
  );
}

function ShadowPopover({
  current,
  onPick,
}: {
  current: string;
  onPick: (token: DesignShadowToken | undefined) => void;
}) {
  return (
    <div className="flex max-w-[200px] flex-wrap gap-1">
      <PopChip active={current === ""} onPick={() => onPick(undefined)}>
        {ds.shadowOptions.default}
      </PopChip>
      {DESIGN_SHADOW_TOKENS.map((tk) => (
        <PopChip key={tk} active={current === tk} onPick={() => onPick(tk as DesignShadowToken)}>
          {ds.shadowOptions[tk]}
        </PopChip>
      ))}
    </div>
  );
}
