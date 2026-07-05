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
  DESIGN_STICKY_MODES,
  DESIGN_STICKY_OFFSETS,
  type DesignAdvanced,
  type DesignBoxSpacing,
  type DesignStickyMode,
  type DesignStickyOffset,
  type DesignStyle,
} from "@/lib/grid-cms/design-style";
import type { WidgetInstance } from "@/lib/grid-cms/schema";
import {
  ANIMATION_PRESET_IDS,
  ANIMATION_DURATION_DEFAULT,
  ANIMATION_DURATION_MAX,
  ANIMATION_DURATION_MIN,
  ANIMATION_DELAY_MAX,
  ANIMATION_DELAY_MIN,
  HOVER_EFFECT_IDS,
  PARALLAX_DEPTHS,
  type AnimationPresetId,
  type AnimationTrigger,
  type HoverEffectId,
  type ParallaxDepth,
  type WidgetAnimation,
} from "@/lib/grid-cms/animation";
import type { WidgetTimeline } from "@/lib/grid-cms/animation-timeline";
import { WidgetTimelineControl } from "./WidgetTimelineControl";
import {
  DAYS_OF_WEEK,
  normalizeDaysOfWeek,
  type VisibilityCondition,
  type VisibilityConditionDateRange,
  type VisibilityConditionTimeOfDay,
  type VisibilityConditionDayOfWeek,
} from "@/lib/grid-cms/conditions";
import { isWrapperLinkEligible } from "@/lib/grid-cms/wrapper-link";
import { TOOLTIP_PLACEMENTS, type TooltipPlacement } from "@/lib/grid-cms/tooltip";
import { he } from "@/lib/i18n/he";

const t = he.admin.pages.detail.structuredEditor.widgetAdvancedSettings;

type Props = {
  widget: WidgetInstance;
  onAdvancedChange: (next: Partial<DesignAdvanced> | undefined) => void;
  /** Spacing is stored under widget.style (sibling to props), not advanced. */
  onStyleChange: (next: Partial<DesignStyle> | undefined) => void;
  /** Phase B2 — sets the widget's entrance animation (sibling to advanced). */
  onAnimationChange?: (next: WidgetAnimation | undefined) => void;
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
  onAnimationChange,
}: Props) {
  const visibility = widget.advanced?.visibility ?? {};
  const padding = widget.style?.spacingBox?.padding;
  // Default to linked mode (single input) when there is no saved padding yet.
  const isLinked = padding ? padding.linked === true : true;
  const sticky = widget.advanced?.sticky;
  const isSticky = Boolean(sticky);
  const stickyMode: DesignStickyMode = sticky?.mode ?? "section";
  const stickyOffset: DesignStickyOffset = sticky?.offset ?? "none";
  const stickyUntilId = sticky?.untilId ?? "";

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

  // ----- Sticky (C3) -----

  function commitSticky(nextSticky: DesignAdvanced["sticky"]) {
    const currentAdvanced = widget.advanced ?? {};
    // Always carry the (possibly undefined) sticky key so the merge consumer
    // overwrites — clearing it — rather than keeping a stale value.
    const nextAdvanced: DesignAdvanced = { ...currentAdvanced, sticky: nextSticky };
    const hasAnyAdvanced = Object.keys(nextAdvanced).some(
      (k) => nextAdvanced[k as keyof DesignAdvanced] !== undefined,
    );
    onAdvancedChange(hasAnyAdvanced ? nextAdvanced : undefined);
  }

  function handleToggleSticky(checked: boolean) {
    commitSticky(
      checked ? { mode: "section", offset: stickyOffset } : undefined,
    );
  }

  // Build the sticky object for a mode (until carries the sentinel id; section
  // and page carry only mode + offset).
  function buildSticky(mode: DesignStickyMode, offset: DesignStickyOffset) {
    return mode === "until"
      ? { mode, offset, untilId: stickyUntilId }
      : { mode, offset };
  }

  function handleStickyMode(mode: DesignStickyMode) {
    if (!isSticky) return;
    commitSticky(buildSticky(mode, stickyOffset));
  }

  function handleStickyOffset(offset: DesignStickyOffset) {
    if (!isSticky) return;
    commitSticky(buildSticky(stickyMode, offset));
  }

  function handleStickyUntilId(value: string) {
    commitSticky({ mode: "until", offset: stickyOffset, untilId: value });
  }

  function stickyOffsetLabel(offset: DesignStickyOffset): string {
    if (offset === "none") return t.stickyOffsetNone;
    if (offset === "sm") return t.stickyOffsetSm;
    if (offset === "md") return t.stickyOffsetMd;
    return t.stickyOffsetLg;
  }

  // ----- Animation (B2) -----

  const entrance = widget.animation?.entrance;
  const hover = widget.animation?.hover;
  const exit = widget.animation?.exit;
  const parallax = widget.animation?.parallax;
  const timeline = widget.animation?.timeline;

  /** Emits a new animation object, dropping it entirely when empty. */
  function emitAnimation(next: WidgetAnimation) {
    if (!onAnimationChange) return;
    onAnimationChange(
      next.entrance || next.hover || next.exit || next.parallax || next.timeline ? next : undefined,
    );
  }

  /** M6 #22 — set/clear the keyframe timeline (sibling to entrance/exit/hover). */
  function handleTimelineChange(next: WidgetTimeline | undefined) {
    emitAnimation({ entrance, hover, exit, parallax, ...(next ? { timeline: next } : {}) });
  }

  function handleAnimationPreset(raw: string) {
    if (!onAnimationChange) return;
    if (raw === "") {
      emitAnimation({ hover, exit, parallax });
      return;
    }
    emitAnimation({
      entrance: {
        presetId: raw as AnimationPresetId,
        duration: entrance?.duration,
        delay: entrance?.delay,
        easing: entrance?.easing,
        trigger: entrance?.trigger,
      },
      hover,
      exit,
      parallax,
    });
  }

  function handleAnimationNumber(key: "duration" | "delay", raw: string) {
    if (!onAnimationChange || !entrance) return;
    const value = raw.trim() === "" ? undefined : Number.parseInt(raw, 10);
    emitAnimation({
      entrance: { ...entrance, [key]: Number.isFinite(value) ? value : undefined },
      hover,
      exit,
      parallax,
    });
  }

  function handleAnimationTrigger(value: string) {
    if (!onAnimationChange || !entrance) return;
    const trigger: AnimationTrigger | undefined =
      value === "viewport" || value === "click" || value === "time"
        ? (value as AnimationTrigger)
        : undefined;
    emitAnimation({ entrance: { ...entrance, trigger }, hover, exit, parallax });
  }

  function handleHoverEffect(value: string) {
    if (!onAnimationChange) return;
    const next = value === "" ? undefined : (value as HoverEffectId);
    emitAnimation({ entrance, hover: next, exit, parallax });
  }

  function handleExitPreset(value: string) {
    if (!onAnimationChange) return;
    emitAnimation({
      entrance,
      hover,
      exit: value === "" ? undefined : { presetId: value as AnimationPresetId },
      parallax,
    });
  }

  function handleParallax(value: string) {
    if (!onAnimationChange) return;
    emitAnimation({
      entrance,
      hover,
      exit,
      parallax: value === "" ? undefined : { depth: value as ParallaxDepth },
    });
  }

  // ----- Visibility conditions (B3) -----

  const conditions = widget.advanced?.conditions;
  const dateRange = conditions?.find(
    (c): c is VisibilityConditionDateRange => c.type === "dateRange",
  );
  const timeOfDay = conditions?.find(
    (c): c is VisibilityConditionTimeOfDay => c.type === "timeOfDay",
  );
  const dayOfWeek = conditions?.find(
    (c): c is VisibilityConditionDayOfWeek => c.type === "dayOfWeek",
  );

  function commitConditions(next: VisibilityCondition[] | undefined) {
    commitAdvancedPatch({ conditions: next });
  }

  function commitAdvancedPatch(next: Partial<DesignAdvanced>) {
    const currentAdvanced = widget.advanced ?? {};
    const nextAdvanced: DesignAdvanced = { ...currentAdvanced, ...next };
    const hasAny = Object.keys(nextAdvanced).some(
      (k) => nextAdvanced[k as keyof DesignAdvanced] !== undefined,
    );
    onAdvancedChange(hasAny ? nextAdvanced : undefined);
  }

  /** Rebuilds the AND-list from its independent parts (date + time + weekday). */
  function setConditionParts(next: {
    dateRange?: VisibilityConditionDateRange | undefined;
    timeOfDay?: VisibilityConditionTimeOfDay | undefined;
    dayOfWeek?: VisibilityConditionDayOfWeek | undefined;
  }) {
    const dr = "dateRange" in next ? next.dateRange : dateRange;
    const tod = "timeOfDay" in next ? next.timeOfDay : timeOfDay;
    const dow = "dayOfWeek" in next ? next.dayOfWeek : dayOfWeek;
    const list: VisibilityCondition[] = [];
    if (dr) list.push(dr);
    if (tod) list.push(tod);
    if (dow && dow.days.length > 0) list.push(dow);
    commitConditions(list.length > 0 ? list : undefined);
  }

  /** Toggle one weekday (0–6) in the dayOfWeek condition. */
  function handleToggleDay(day: number) {
    const current = dayOfWeek ? normalizeDaysOfWeek(dayOfWeek.days) : [];
    const nextDays = current.includes(day)
      ? current.filter((d) => d !== day)
      : normalizeDaysOfWeek([...current, day]);
    setConditionParts({
      dayOfWeek: nextDays.length > 0 ? { type: "dayOfWeek", days: nextDays } : undefined,
    });
  }

  function handleToggleCondition(on: boolean) {
    setConditionParts({ dateRange: on ? { type: "dateRange" } : undefined });
  }

  function handleConditionDate(key: "start" | "end", value: string) {
    setConditionParts({
      dateRange: {
        type: "dateRange",
        start: dateRange?.start,
        end: dateRange?.end,
        [key]: value || undefined,
      },
    });
  }

  function handleToggleTimeCondition(on: boolean) {
    setConditionParts({ timeOfDay: on ? { type: "timeOfDay" } : undefined });
  }

  function handleConditionTime(key: "from" | "to", value: string) {
    setConditionParts({
      timeOfDay: {
        type: "timeOfDay",
        from: timeOfDay?.from,
        to: timeOfDay?.to,
        [key]: value || undefined,
      },
    });
  }

  // ----- Wrapper link (W1) -----
  const wrapperLink = widget.advanced?.wrapperLink;
  const wrapperEligible = isWrapperLinkEligible(widget.type);

  function handleWrapperHref(value: string) {
    const href = value.trim();
    commitAdvancedPatch({
      wrapperLink: href
        ? { href, ...(wrapperLink?.newTab ? { newTab: true } : {}) }
        : undefined,
    });
  }

  function handleWrapperNewTab(on: boolean) {
    if (!wrapperLink) return;
    commitAdvancedPatch({
      wrapperLink: { href: wrapperLink.href, ...(on ? { newTab: true } : {}) },
    });
  }

  // ----- Tooltip (M1) -----
  const tooltip = widget.advanced?.tooltip;

  function handleTooltipText(value: string) {
    const text = value.trim();
    commitAdvancedPatch({
      tooltip: text ? { text, placement: tooltip?.placement ?? "top" } : undefined,
    });
  }

  function handleTooltipPlacement(value: string) {
    if (!tooltip) return;
    const placement: TooltipPlacement = (TOOLTIP_PLACEMENTS as readonly string[]).includes(value)
      ? (value as TooltipPlacement)
      : "top";
    commitAdvancedPatch({ tooltip: { text: tooltip.text, placement } });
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

      {/* Sticky Group — C3 */}
      <div className="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
        <p className="text-[12px] font-bold text-slate-800 pb-1 border-b border-gray-150">
          {t.stickyGroupTitle}
        </p>

        <label className="flex cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            checked={isSticky}
            onChange={(e) => handleToggleSticky(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-gray-300 text-indigo-600 accent-indigo-600"
          />
          <span className="text-[12.5px] text-slate-700">
            {t.stickyEnableLabel}
          </span>
        </label>

        {isSticky && (
          <>
          {/* M1 — sticky mode: section (CSS, bounded) or until (runtime, sentinel id). */}
          <label className="flex flex-col gap-1">
            <span className="text-[11.5px] font-medium text-slate-500">
              {t.stickyModeLabel}
            </span>
            <select
              value={stickyMode}
              onChange={(e) => handleStickyMode(e.target.value as DesignStickyMode)}
              className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-[12.5px] text-slate-900 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
            >
              {DESIGN_STICKY_MODES.map((m) => (
                <option key={m} value={m}>
                  {t.stickyModes[m]}
                </option>
              ))}
            </select>
          </label>
          {stickyMode === "until" ? (
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px] font-medium text-slate-500">
                {t.stickyUntilIdLabel}
              </span>
              <input
                type="text"
                dir="ltr"
                value={stickyUntilId}
                onChange={(e) => handleStickyUntilId(e.target.value)}
                placeholder="footer"
                className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-[12.5px] text-slate-900 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
              />
            </label>
          ) : null}
          <div className="space-y-1.5">
            <span className="text-[11.5px] font-medium text-slate-500">
              {t.stickyOffsetLabel}
            </span>
            <div className="grid grid-cols-4 gap-1.5">
              {DESIGN_STICKY_OFFSETS.map((offset) => {
                const active = stickyOffset === offset;
                return (
                  <button
                    key={offset}
                    type="button"
                    onClick={() => handleStickyOffset(offset)}
                    className={`rounded-md border px-2 py-1.5 text-[11.5px] transition-colors ${
                      active
                        ? "border-indigo-400 bg-indigo-50 font-medium text-indigo-700"
                        : "border-gray-200 bg-white text-slate-600 hover:border-gray-300"
                    }`}
                  >
                    {stickyOffsetLabel(offset)}
                  </button>
                );
              })}
            </div>
          </div>
          </>
        )}

        <p className="text-[10.5px] leading-4 text-slate-400">{t.stickyHint}</p>
      </div>

      {/* Animation Group — B2 */}
      {onAnimationChange ? (
        <div className="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
          <p className="text-[12px] font-bold text-slate-800 pb-1 border-b border-gray-150">
            {t.animationGroupTitle}
          </p>

          <label className="flex flex-col gap-1">
            <span className="text-[11.5px] font-medium text-slate-500">
              {t.animationPresetLabel}
            </span>
            <select
              value={entrance?.presetId ?? ""}
              onChange={(e) => handleAnimationPreset(e.target.value)}
              className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-[12.5px] text-slate-900 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
            >
              <option value="">{t.animationNone}</option>
              {ANIMATION_PRESET_IDS.map((id) => (
                <option key={id} value={id}>
                  {t.animationPresets[id]}
                </option>
              ))}
            </select>
          </label>

          {entrance ? (
            <label className="flex flex-col gap-1">
              <span className="text-[11.5px] font-medium text-slate-500">
                {t.animationTriggerLabel}
              </span>
              <select
                value={entrance.trigger ?? "load"}
                onChange={(e) => handleAnimationTrigger(e.target.value)}
                className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-[12.5px] text-slate-900 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
              >
                <option value="load">{t.animationTriggerLoad}</option>
                <option value="viewport">{t.animationTriggerViewport}</option>
                <option value="click">{t.animationTriggerClick}</option>
                <option value="time">{t.animationTriggerTime}</option>
              </select>
            </label>
          ) : null}

          {/* B2 — replay on viewport re-entry (only for the viewport trigger). */}
          {entrance && entrance.trigger === "viewport" ? (
            <label className="flex items-center gap-2 text-[11.5px] text-slate-600">
              <input
                type="checkbox"
                checked={!!entrance.replay}
                onChange={(e) =>
                  emitAnimation({ entrance: { ...entrance, replay: e.target.checked }, hover, exit })
                }
              />
              {t.animationReplay}
            </label>
          ) : null}

          {entrance ? (
            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-500">
                  {t.animationDurationLabel}
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={ANIMATION_DURATION_MIN}
                  max={ANIMATION_DURATION_MAX}
                  step={50}
                  dir="ltr"
                  placeholder={String(ANIMATION_DURATION_DEFAULT)}
                  value={entrance.duration ?? ""}
                  onChange={(e) => handleAnimationNumber("duration", e.target.value)}
                  className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-[12px] text-slate-900 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-500">
                  {t.animationDelayLabel}
                </span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={ANIMATION_DELAY_MIN}
                  max={ANIMATION_DELAY_MAX}
                  step={50}
                  dir="ltr"
                  placeholder="0"
                  value={entrance.delay ?? ""}
                  onChange={(e) => handleAnimationNumber("delay", e.target.value)}
                  className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-[12px] text-slate-900 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
                />
              </label>
            </div>
          ) : null}

          <label className="flex flex-col gap-1">
            <span className="text-[11.5px] font-medium text-slate-500">
              {t.animationHoverLabel}
            </span>
            <select
              value={hover ?? ""}
              onChange={(e) => handleHoverEffect(e.target.value)}
              className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-[12.5px] text-slate-900 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
            >
              <option value="">{t.animationHoverNone}</option>
              {HOVER_EFFECT_IDS.map((id) => (
                <option key={id} value={id}>
                  {t.animationHoverEffects[id]}
                </option>
              ))}
            </select>
          </label>

          {/* B2 — exit animation (plays on viewport-leave). */}
          <label className="flex flex-col gap-1">
            <span className="text-[11.5px] font-medium text-slate-500">
              {t.animationExitLabel}
            </span>
            <select
              value={exit?.presetId ?? ""}
              onChange={(e) => handleExitPreset(e.target.value)}
              className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-[12.5px] text-slate-900 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
            >
              <option value="">{t.animationExitNone}</option>
              {ANIMATION_PRESET_IDS.map((id) => (
                <option key={id} value={id}>
                  {t.animationPresets[id]}
                </option>
              ))}
            </select>
          </label>

          {/* M3 — mouse-parallax (foreground follows the pointer; needs JS + a fine pointer). */}
          <label className="flex flex-col gap-1">
            <span className="text-[11.5px] font-medium text-slate-500">
              {t.animationParallaxLabel}
            </span>
            <select
              value={parallax?.depth ?? ""}
              onChange={(e) => handleParallax(e.target.value)}
              className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-[12.5px] text-slate-900 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
            >
              <option value="">{t.animationParallaxNone}</option>
              {PARALLAX_DEPTHS.map((id) => (
                <option key={id} value={id}>
                  {t.animationParallaxDepths[id]}
                </option>
              ))}
            </select>
          </label>

          <p className="text-[10.5px] leading-4 text-slate-400">
            {t.animationHint}
          </p>
        </div>
      ) : null}

      {/* Wrapper link Group — W1 (eligible content widgets only) */}
      {wrapperEligible ? (
        <div className="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
          <p className="text-[12px] font-bold text-slate-800 pb-1 border-b border-gray-150">
            {t.wrapperLinkGroupTitle}
          </p>
          <label className="flex flex-col gap-1">
            <span className="text-[11.5px] font-medium text-slate-500">
              {t.wrapperLinkHrefLabel}
            </span>
            <input
              type="text"
              dir="ltr"
              value={wrapperLink?.href ?? ""}
              onChange={(e) => handleWrapperHref(e.target.value)}
              placeholder="https://…  /  /page  /  #anchor"
              className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-[12.5px] text-slate-900 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
            />
          </label>
          {wrapperLink ? (
            <label className="flex cursor-pointer items-center gap-2.5">
              <input
                type="checkbox"
                checked={!!wrapperLink.newTab}
                onChange={(e) => handleWrapperNewTab(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-gray-300 text-indigo-600 accent-indigo-600"
              />
              <span className="text-[12.5px] text-slate-700">
                {t.wrapperLinkNewTab}
              </span>
            </label>
          ) : null}
          <p className="text-[10.5px] leading-4 text-slate-400">
            {t.wrapperLinkHint}
          </p>
        </div>
      ) : null}

      {/* Tooltip Group — M1 (pure-CSS hover/focus tooltip, any widget) */}
      <div className="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
        <p className="text-[12px] font-bold text-slate-800 pb-1 border-b border-gray-150">
          {t.tooltipGroupTitle}
        </p>
        <label className="flex flex-col gap-1">
          <span className="text-[11.5px] font-medium text-slate-500">
            {t.tooltipTextLabel}
          </span>
          <input
            type="text"
            value={tooltip?.text ?? ""}
            onChange={(e) => handleTooltipText(e.target.value)}
            className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-[12.5px] text-slate-900 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
          />
        </label>
        {tooltip ? (
          <label className="flex flex-col gap-1">
            <span className="text-[11.5px] font-medium text-slate-500">
              {t.tooltipPlacementLabel}
            </span>
            <select
              value={tooltip.placement}
              onChange={(e) => handleTooltipPlacement(e.target.value)}
              className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-[12.5px] text-slate-900 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
            >
              {TOOLTIP_PLACEMENTS.map((p) => (
                <option key={p} value={p}>
                  {t.tooltipPlacements[p]}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <p className="text-[10.5px] leading-4 text-slate-400">{t.tooltipHint}</p>
      </div>

      {/* Visibility conditions Group — B3 */}
      <div className="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-3">
        <p className="text-[12px] font-bold text-slate-800 pb-1 border-b border-gray-150">
          {t.conditionsGroupTitle}
        </p>

        <label className="flex cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            checked={!!dateRange}
            onChange={(e) => handleToggleCondition(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-gray-300 text-indigo-600 accent-indigo-600"
          />
          <span className="text-[12.5px] text-slate-700">
            {t.conditionEnableLabel}
          </span>
        </label>

        {dateRange ? (
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-slate-500">
                {t.conditionStartLabel}
              </span>
              <input
                type="date"
                dir="ltr"
                value={dateRange.start ?? ""}
                onChange={(e) => handleConditionDate("start", e.target.value)}
                className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-[12px] text-slate-900 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-slate-500">
                {t.conditionEndLabel}
              </span>
              <input
                type="date"
                dir="ltr"
                value={dateRange.end ?? ""}
                onChange={(e) => handleConditionDate("end", e.target.value)}
                className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-[12px] text-slate-900 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
              />
            </label>
          </div>
        ) : null}

        <label className="flex cursor-pointer items-center gap-2.5 border-t border-gray-150 pt-3">
          <input
            type="checkbox"
            checked={!!timeOfDay}
            onChange={(e) => handleToggleTimeCondition(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-gray-300 text-indigo-600 accent-indigo-600"
          />
          <span className="text-[12.5px] text-slate-700">
            {t.conditionTimeEnableLabel}
          </span>
        </label>

        {timeOfDay ? (
          <div className="grid grid-cols-2 gap-2">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-slate-500">
                {t.conditionFromLabel}
              </span>
              <input
                type="time"
                dir="ltr"
                value={timeOfDay.from ?? ""}
                onChange={(e) => handleConditionTime("from", e.target.value)}
                className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-[12px] text-slate-900 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] text-slate-500">
                {t.conditionToLabel}
              </span>
              <input
                type="time"
                dir="ltr"
                value={timeOfDay.to ?? ""}
                onChange={(e) => handleConditionTime("to", e.target.value)}
                className="w-full rounded-md border border-gray-200 bg-white px-2 py-1.5 text-[12px] text-slate-900 outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
              />
            </label>
          </div>
        ) : null}

        {/* M1.5 — day-of-week condition: visible only on the chosen weekdays. */}
        <div className="border-t border-gray-150 pt-3">
          <span className="text-[12.5px] text-slate-700">{t.conditionDaysLabel}</span>
          <div className="mt-1.5 grid grid-cols-7 gap-1">
            {DAYS_OF_WEEK.map((day) => {
              const active = !!dayOfWeek && normalizeDaysOfWeek(dayOfWeek.days).includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => handleToggleDay(day)}
                  className={`rounded-md border px-1 py-1.5 text-[11px] transition-colors ${
                    active
                      ? "border-indigo-400 bg-indigo-50 font-medium text-indigo-700"
                      : "border-gray-200 bg-white text-slate-600 hover:border-gray-300"
                  }`}
                >
                  {t.conditionDayShort[day]}
                </button>
              );
            })}
          </div>
        </div>

        <p className="text-[10.5px] leading-4 text-slate-400">
          {t.conditionHint}
        </p>
        {timeOfDay ? (
          <p className="text-[10.5px] leading-4 text-slate-400">
            {t.conditionTimeHint}
          </p>
        ) : null}
      </div>

      {/* D6 (M5 #17) — scoped custom CSS. Allowlisted declarations only; stored
          canonical (the normaliser drops anything unsafe). Commit on blur. */}
      <div className="space-y-2 rounded-lg border border-gray-200 bg-gray-50 p-3">
        <p className="text-[12px] font-bold text-slate-800 pb-1 border-b border-gray-150">
          {t.customCssLabel}
        </p>
        <textarea
          key={widget.id}
          dir="ltr"
          rows={3}
          defaultValue={widget.advanced?.customCss ?? ""}
          onBlur={(e) => commitAdvancedPatch({ customCss: e.target.value })}
          placeholder={t.customCssPlaceholder}
          spellCheck={false}
          className="w-full rounded-md border border-gray-200 bg-white px-2.5 py-1.5 font-mono text-[12px] text-slate-900 outline-none transition-colors focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
        />
        <p className="text-[10.5px] leading-4 text-slate-400">{t.customCssHint}</p>
      </div>

      {/* M6 #22 — keyframe timeline authoring (only when the widget can animate). */}
      {onAnimationChange ? (
        <WidgetTimelineControl timeline={timeline} onChange={handleTimelineChange} />
      ) : null}
    </div>
  );
}
