"use client";

/**
 * WidgetAdvancedControls — Phase X8F (visibility) + X8H (spacing).
 *
 * Two groups:
 *   1. Spacing — Elementor-like numeric Padding controls. Linked (one value for
 *      all sides) or unlinked (top/right/bottom/left). px only, 0-200, empty =
 *      unset. Stored under `widget.style.spacingBox.padding` (sibling to props)
 *      via `onStyleChange`. Margin is intentionally not offered (deferred).
 *   2. Responsive visibility — hide per breakpoint. Stored under
 *      `widget.advanced.visibility` via `onAdvancedChange`.
 *
 * All display strings come from he.ts — no Hebrew is hard-coded here.
 */

import {
  DESIGN_BOX_SPACING_MAX,
  DESIGN_BOX_SPACING_MIN,
  type DesignAdvanced,
  type DesignBoxSpacing,
  type DesignStyle,
} from "@/lib/grid-cms/design-style";
import type { WidgetInstance } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";

const t = he.admin.pages.detail.structuredEditor.widgetAdvancedSettings;

type Props = {
  widget: WidgetInstance;
  onAdvancedChange: (next: Partial<DesignAdvanced> | undefined) => void;
  /** Spacing is stored under widget.style (sibling to props), not advanced. */
  onStyleChange: (next: Partial<DesignStyle> | undefined) => void;
};

const numberInputClass =
  "w-full rounded-md border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-[12.5px] text-slate-900 outline-none transition-colors focus:border-indigo-400 focus:bg-white focus:ring-1 focus:ring-indigo-400";

type Side = "top" | "right" | "bottom" | "left";
const SIDES: Side[] = ["top", "right", "bottom", "left"];

function sideLabel(side: Side): string {
  if (side === "top") return t.sideTop;
  if (side === "right") return t.sideRight;
  if (side === "bottom") return t.sideBottom;
  return t.sideLeft;
}

/** Parses a raw input into a clamped integer, or undefined when empty/invalid. */
function parseSideInput(raw: string): number | undefined {
  if (raw.trim() === "") return undefined;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed)) return undefined;
  return Math.max(
    DESIGN_BOX_SPACING_MIN,
    Math.min(DESIGN_BOX_SPACING_MAX, parsed),
  );
}

function hasAnySide(padding: DesignBoxSpacing | undefined): boolean {
  if (!padding) return false;
  return SIDES.some((side) => typeof padding[side] === "number");
}

export function WidgetAdvancedControls({
  widget,
  onAdvancedChange,
  onStyleChange,
}: Props) {
  const visibility = widget.advanced?.visibility ?? {};
  const padding = widget.style?.spacingBox?.padding;
  // Default to linked mode (single input) when there is no saved padding yet.
  const isLinked = padding ? padding.linked === true : true;

  // ----- Spacing (padding) -----

  function commitPadding(next: DesignBoxSpacing | undefined) {
    onStyleChange({ spacingBox: next ? { padding: next } : undefined });
  }

  function handleLinkedValueChange(raw: string) {
    const value = parseSideInput(raw);
    if (value === undefined) {
      commitPadding(undefined);
      return;
    }
    commitPadding({
      top: value,
      right: value,
      bottom: value,
      left: value,
      linked: true,
      unit: "px",
    });
  }

  function handleSideChange(side: Side, raw: string) {
    const value = parseSideInput(raw);
    const next: DesignBoxSpacing = {
      top: padding?.top,
      right: padding?.right,
      bottom: padding?.bottom,
      left: padding?.left,
      unit: "px",
    };
    if (value === undefined) {
      delete next[side];
    } else {
      next[side] = value;
    }
    // Unlinked mode: omit `linked` so the UI shows per-side inputs.
    if (!hasAnySide(next)) {
      commitPadding(undefined);
      return;
    }
    commitPadding(next);
  }

  function handleToggleLink(checked: boolean) {
    if (checked) {
      // Unlinked → linked: collapse to a single value (first defined side).
      const value =
        padding?.top ?? padding?.right ?? padding?.bottom ?? padding?.left;
      if (value === undefined) {
        commitPadding(undefined);
        return;
      }
      commitPadding({
        top: value,
        right: value,
        bottom: value,
        left: value,
        linked: true,
        unit: "px",
      });
    } else {
      // Linked → unlinked: keep the four current values, drop the linked flag.
      if (!hasAnySide(padding)) {
        commitPadding(undefined);
        return;
      }
      commitPadding({
        top: padding?.top,
        right: padding?.right,
        bottom: padding?.bottom,
        left: padding?.left,
        unit: "px",
      });
    }
  }

  // ----- Responsive visibility -----

  function updateVisibility(
    key: "hideDesktop" | "hideTablet" | "hideMobile",
    checked: boolean,
  ) {
    const currentVisibility = widget.advanced?.visibility ?? {};
    const nextVisibility = { ...currentVisibility };

    if (checked) {
      nextVisibility[key] = true;
    } else {
      delete nextVisibility[key];
    }

    const hasAnyVisibility = Object.keys(nextVisibility).some(
      (k) => nextVisibility[k as keyof typeof nextVisibility] === true,
    );

    const nextAdvancedVisibility = hasAnyVisibility ? nextVisibility : undefined;
    const currentAdvanced = widget.advanced ?? {};
    const nextAdvanced = { ...currentAdvanced, visibility: nextAdvancedVisibility };

    if (nextAdvanced.visibility === undefined) {
      delete nextAdvanced.visibility;
    }

    const hasAnyAdvanced = Object.keys(nextAdvanced).some(
      (k) => nextAdvanced[k as keyof DesignAdvanced] !== undefined,
    );

    onAdvancedChange(hasAnyAdvanced ? nextAdvanced : undefined);
  }

  return (
    <div className="space-y-4">
      {/* Spacing (padding) Group — X8H */}
      <div className="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
        <p className="text-[12px] font-bold text-slate-800 pb-1 border-b border-gray-150">
          {t.spacingGroupTitle}
        </p>

        <div className="flex items-center justify-between gap-2">
          <span className="text-[11.5px] font-medium text-slate-500">
            {t.paddingLabel}
          </span>
          <label className="flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={isLinked}
              onChange={(e) => handleToggleLink(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-gray-300 text-indigo-600 accent-indigo-600"
            />
            <span className="text-[10.5px] text-slate-500">
              {t.linkSidesLabel}
            </span>
          </label>
        </div>

        {isLinked ? (
          <label className="flex flex-col gap-1">
            <span className="text-[11px] text-slate-500">{t.allSidesLabel}</span>
            <div className="relative">
              <input
                type="number"
                inputMode="numeric"
                min={DESIGN_BOX_SPACING_MIN}
                max={DESIGN_BOX_SPACING_MAX}
                step={1}
                dir="ltr"
                value={padding?.top ?? ""}
                onChange={(e) => handleLinkedValueChange(e.target.value)}
                className={`${numberInputClass} pe-9`}
              />
              <span className="pointer-events-none absolute inset-y-0 end-2.5 flex items-center text-[10.5px] text-slate-400">
                {t.pxSuffix}
              </span>
            </div>
          </label>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {SIDES.map((side) => (
              <label key={side} className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-500">
                  {sideLabel(side)}
                </span>
                <div className="relative">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={DESIGN_BOX_SPACING_MIN}
                    max={DESIGN_BOX_SPACING_MAX}
                    step={1}
                    dir="ltr"
                    value={padding?.[side] ?? ""}
                    onChange={(e) => handleSideChange(side, e.target.value)}
                    className={`${numberInputClass} pe-9`}
                  />
                  <span className="pointer-events-none absolute inset-y-0 end-2.5 flex items-center text-[10.5px] text-slate-400">
                    {t.pxSuffix}
                  </span>
                </div>
              </label>
            ))}
          </div>
        )}

        <p className="text-[10.5px] leading-4 text-slate-400">{t.spacingHint}</p>
        <p className="text-[10.5px] leading-4 text-slate-400">
          {t.marginDeferredNote}
        </p>
      </div>

      {/* Responsive Visibility Group — X8F */}
      <div className="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
        <p className="text-[12px] font-bold text-slate-800 pb-1 border-b border-gray-150">
          {t.visibilityGroup}
        </p>

        <label className="flex cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            checked={visibility.hideDesktop === true}
            onChange={(e) => updateVisibility("hideDesktop", e.target.checked)}
            className="h-3.5 w-3.5 rounded border-gray-300 text-indigo-600 accent-indigo-600"
          />
          <span className="text-[12.5px] text-slate-700">{t.hideDesktop}</span>
        </label>

        <label className="flex cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            checked={visibility.hideTablet === true}
            onChange={(e) => updateVisibility("hideTablet", e.target.checked)}
            className="h-3.5 w-3.5 rounded border-gray-300 text-indigo-600 accent-indigo-600"
          />
          <span className="text-[12.5px] text-slate-700">{t.hideTablet}</span>
        </label>

        <label className="flex cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            checked={visibility.hideMobile === true}
            onChange={(e) => updateVisibility("hideMobile", e.target.checked)}
            className="h-3.5 w-3.5 rounded border-gray-300 text-indigo-600 accent-indigo-600"
          />
          <span className="text-[12.5px] text-slate-700">{t.hideMobile}</span>
        </label>

        <p className="text-[10.5px] leading-4 text-slate-400">
          {t.visibilityHint}
        </p>
      </div>
    </div>
  );
}
