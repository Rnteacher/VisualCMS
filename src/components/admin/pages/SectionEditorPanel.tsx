"use client";

import type {
  GridSection,
  GridSectionSettings,
  WidgetPlacement,
  WidgetType,
} from "@/lib/grid-cms/schema";
import type { WidgetPartialProps } from "@/lib/grid-cms/editor-utils";
import { DESIGN_GRADIENT_TYPES, type DesignGradient, type DesignGradientStop, type DesignGradientType } from "@/lib/grid-cms/design-style";
import { ANIMATION_PRESET_IDS, type AnimationPresetId } from "@/lib/grid-cms/animation";
import { SCENE_STAGGER_DEFAULT, normalizeSectionScene } from "@/lib/grid-cms/scene-utils";
import { he } from "@/lib/i18n/he";
import { WidgetEditorPanel } from "./WidgetEditorPanel";

/** Read a section gradient stop's hex (custom stops only; "" otherwise). */
function gradientHex(gradient: DesignGradient | undefined, index: number): string {
  const color = gradient?.stops?.[index]?.color;
  return color && color.kind === "custom" ? color.hex : "";
}

/** True when the gradient has a (third) middle stop. */
function gradientHasMid(gradient: DesignGradient | undefined): boolean {
  return (gradient?.stops?.length ?? 0) >= 3;
}
/** Start = first stop, end = LAST stop (2 or 3 stops), mid = middle stop (3-stop only). */
function gStart(g: DesignGradient | undefined): string {
  return gradientHex(g, 0) || "#2563eb";
}
function gEnd(g: DesignGradient | undefined): string {
  return gradientHex(g, (g?.stops?.length ?? 2) - 1) || "#f97316";
}
function gMid(g: DesignGradient | undefined): string {
  return gradientHasMid(g) ? gradientHex(g, 1) || "#8b5cf6" : "#8b5cf6";
}

/** Build a section gradient with 2 stops, or 3 when `mid` is supplied. */
function makeSectionGradient(
  start: string,
  end: string,
  angle: number,
  animated?: boolean,
  mid?: string,
  type: DesignGradientType = "linear",
): DesignGradient {
  const stops: DesignGradientStop[] = mid
    ? [
        { color: { kind: "custom", hex: start } },
        { color: { kind: "custom", hex: mid } },
        { color: { kind: "custom", hex: end } },
      ]
    : [
        { color: { kind: "custom", hex: start } },
        { color: { kind: "custom", hex: end } },
      ];
  return { type, angle, stops, ...(animated ? { animated: true } : {}) };
}

/** The gradient's geometry type (default linear). */
function gType(g: DesignGradient | undefined): DesignGradientType {
  return g?.type === "radial" ? "radial" : "linear";
}

const WIDGET_TYPES: WidgetType[] = [
  "hero",
  "richText",
  "image",
  "video",
  "embed",
  "cta",
  "divider",
  "spacer",
  "icon",
];

const WIDGET_LABELS: Record<WidgetType, string> = {
  hero: he.admin.pages.detail.structuredEditor.widgetLabels.hero,
  richText: he.admin.pages.detail.structuredEditor.widgetLabels.richText,
  image: he.admin.pages.detail.structuredEditor.widgetLabels.image,
  video: he.admin.pages.detail.structuredEditor.widgetLabels.video,
  embed: he.admin.pages.detail.structuredEditor.widgetLabels.embed,
  cta: he.admin.pages.detail.structuredEditor.widgetLabels.cta,
  heading: he.admin.pages.detail.structuredEditor.widgetLabels.heading,
  text: he.admin.pages.detail.structuredEditor.widgetLabels.text,
  button: he.admin.pages.detail.structuredEditor.widgetLabels.button,
  divider: he.admin.pages.detail.structuredEditor.widgetLabels.divider,
  spacer: he.admin.pages.detail.structuredEditor.widgetLabels.spacer,
  icon: he.admin.pages.detail.structuredEditor.widgetLabels.icon,
  dynamicField: he.admin.pages.detail.structuredEditor.widgetLabels.dynamicField,
  nav: he.admin.pages.detail.structuredEditor.widgetLabels.nav,
  cards: he.admin.pages.detail.structuredEditor.widgetLabels.cards,
  cardsGrid: he.admin.pages.detail.structuredEditor.widgetLabels.cardsGrid,
  componentInstance: he.admin.pages.detail.structuredEditor.widgetLabels.componentInstance,
  tabs: he.admin.pages.detail.structuredEditor.widgetLabels.tabs,
  accordion: he.admin.pages.detail.structuredEditor.widgetLabels.accordion,
  gallery: he.admin.pages.detail.structuredEditor.widgetLabels.gallery,
  socialLinks: he.admin.pages.detail.structuredEditor.widgetLabels.socialLinks,
  stats: he.admin.pages.detail.structuredEditor.widgetLabels.stats,
  logoStrip: he.admin.pages.detail.structuredEditor.widgetLabels.logoStrip,
  testimonial: he.admin.pages.detail.structuredEditor.widgetLabels.testimonial,
  featureList: he.admin.pages.detail.structuredEditor.widgetLabels.featureList,
  faq: he.admin.pages.detail.structuredEditor.widgetLabels.faq,
  timeline: he.admin.pages.detail.structuredEditor.widgetLabels.timeline,
  map: he.admin.pages.detail.structuredEditor.widgetLabels.map,
  table: he.admin.pages.detail.structuredEditor.widgetLabels.table,
  list: he.admin.pages.detail.structuredEditor.widgetLabels.list,
  anchorMenu: he.admin.pages.detail.structuredEditor.widgetLabels.anchorMenu,
  badge: he.admin.pages.detail.structuredEditor.widgetLabels.badge,
  shape: he.admin.pages.detail.structuredEditor.widgetLabels.shape,
  chart: he.admin.pages.detail.structuredEditor.widgetLabels.chart,
  countdown: he.admin.pages.detail.structuredEditor.widgetLabels.countdown,
  alert: he.admin.pages.detail.structuredEditor.widgetLabels.alert,
  pricing: he.admin.pages.detail.structuredEditor.widgetLabels.pricing,
  form: he.admin.pages.detail.structuredEditor.widgetLabels.form,
  listing: he.admin.pages.detail.structuredEditor.widgetLabels.listing,
  progress: he.admin.pages.detail.structuredEditor.widgetLabels.progress,
  rating: he.admin.pages.detail.structuredEditor.widgetLabels.rating,
  imageCompare: he.admin.pages.detail.structuredEditor.widgetLabels.imageCompare,
  flipCard: he.admin.pages.detail.structuredEditor.widgetLabels.flipCard,
  carousel: he.admin.pages.detail.structuredEditor.widgetLabels.carousel,
  frame: he.admin.pages.detail.structuredEditor.widgetLabels.frame,
};

const MAX_WIDTH_OPTIONS: GridSectionSettings["maxWidth"][] = [
  "narrow",
  "normal",
  "wide",
  "full",
];

const BACKGROUND_OPTIONS: GridSectionSettings["background"][] = [
  "default",
  "muted",
  "dark",
  "brand",
];

const PADDING_Y_OPTIONS: GridSectionSettings["paddingY"][] = [
  "none",
  "sm",
  "md",
  "lg",
  "xl",
];

const selectClass =
  "w-full rounded border border-zinc-200 bg-white px-2.5 py-1.5 text-sm text-zinc-900 " +
  "focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400";

type Props = {
  section: GridSection;
  sectionIndex: number;
  canRemoveSection: boolean;
  expandedWidgets: ReadonlySet<string>;
  onAddWidget: (sectionId: string, widgetType: WidgetType) => void;
  onRemoveWidget: (widgetId: string) => void;
  onToggleWidget: (widgetId: string) => void;
  onWidgetPropsChange: (widgetId: string, nextProps: WidgetPartialProps) => void;
  onWidgetPlacementChange: (
    widgetId: string,
    nextPlacement: Partial<Omit<WidgetPlacement, "widgetId">>,
  ) => void;
  onRemoveSection: (sectionId: string) => void;
  onSectionSettingsChange: (
    sectionId: string,
    nextSettings: Partial<GridSectionSettings>,
  ) => void;
};

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-semibold text-zinc-500">{label}</span>
      {children}
    </label>
  );
}

export function SectionEditorPanel({
  section,
  sectionIndex,
  canRemoveSection,
  expandedWidgets,
  onAddWidget,
  onRemoveWidget,
  onToggleWidget,
  onWidgetPropsChange,
  onWidgetPlacementChange,
  onRemoveSection,
  onSectionSettingsChange,
}: Props) {
  const t = he.admin.pages.detail.structuredEditor;
  const settings = t.sectionSettings;
  const animationPresets = t.widgetAdvancedSettings.animationPresets;
  const grad = t.widgetDesignSettings;

  return (
    <section className="rounded-lg border border-zinc-200 bg-white p-4">
      <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-zinc-700">
            {t.sectionLabel} {sectionIndex + 1}
          </h3>
          <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-zinc-500">
            {settings.title}
          </p>
        </div>

        {canRemoveSection ? (
          <button
            type="button"
            onClick={() => onRemoveSection(section.id)}
            className="self-start rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-700 transition-colors hover:border-red-300 hover:bg-red-50"
          >
            {t.removeSection}
          </button>
        ) : null}
      </div>

      <div className="mb-4 grid gap-3 md:grid-cols-3">
        <Field label={settings.maxWidth}>
          <select
            value={section.settings.maxWidth}
            onChange={(event) =>
              onSectionSettingsChange(section.id, {
                maxWidth: event.target.value as GridSectionSettings["maxWidth"],
              })
            }
            className={selectClass}
          >
            {MAX_WIDTH_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {settings.maxWidthOptions[value]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={settings.background}>
          <select
            value={section.settings.background}
            onChange={(event) =>
              onSectionSettingsChange(section.id, {
                background: event.target.value as GridSectionSettings["background"],
              })
            }
            className={selectClass}
          >
            {BACKGROUND_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {settings.backgroundOptions[value]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={settings.paddingY}>
          <select
            value={section.settings.paddingY}
            onChange={(event) =>
              onSectionSettingsChange(section.id, {
                paddingY: event.target.value as GridSectionSettings["paddingY"],
              })
            }
            className={selectClass}
          >
            {PADDING_Y_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {settings.paddingYOptions[value]}
              </option>
            ))}
          </select>
        </Field>

        {/* M3 — sequenced-entrance "scene" (staggered widget reveal, zero-JS). */}
        <Field label={settings.sceneLabel}>
          <select
            value={normalizeSectionScene(section.settings.scene)?.preset ?? ""}
            onChange={(event) => {
              const preset = event.target.value;
              onSectionSettingsChange(section.id, {
                scene: preset
                  ? {
                      preset: preset as AnimationPresetId,
                      stagger: normalizeSectionScene(section.settings.scene)?.stagger ?? SCENE_STAGGER_DEFAULT,
                      baseDelay: normalizeSectionScene(section.settings.scene)?.baseDelay ?? 0,
                      // Preserve the chosen trigger across a preset change.
                      ...(normalizeSectionScene(section.settings.scene)?.trigger === "viewport"
                        ? { trigger: "viewport" as const }
                        : {}),
                    }
                  : undefined,
              });
            }}
            className={selectClass}
          >
            <option value="">{settings.sceneNone}</option>
            {ANIMATION_PRESET_IDS.map((id) => (
              <option key={id} value={id}>
                {animationPresets[id]}
              </option>
            ))}
          </select>
        </Field>

        {normalizeSectionScene(section.settings.scene) ? (
          <>
            <Field label={settings.sceneStaggerLabel}>
              <input
                type="number"
                min={0}
                max={1000}
                step={20}
                value={normalizeSectionScene(section.settings.scene)!.stagger}
                onChange={(event) => {
                  const current = normalizeSectionScene(section.settings.scene)!;
                  onSectionSettingsChange(section.id, {
                    scene: { ...current, stagger: Number(event.target.value) },
                  });
                }}
                className={selectClass}
              />
            </Field>
            {/* M2 — when the staggered reveal plays: on load (zero-JS) or on scroll-in. */}
            <Field label={settings.sceneTriggerLabel}>
              <select
                value={normalizeSectionScene(section.settings.scene)!.trigger ?? "load"}
                onChange={(event) => {
                  const current = normalizeSectionScene(section.settings.scene)!;
                  const trigger = event.target.value;
                  onSectionSettingsChange(section.id, {
                    scene:
                      trigger === "viewport"
                        ? { ...current, trigger: "viewport" }
                        : { preset: current.preset, stagger: current.stagger, baseDelay: current.baseDelay, ...(current.duration !== undefined ? { duration: current.duration } : {}), ...(current.easing !== undefined ? { easing: current.easing } : {}) },
                  });
                }}
                className={selectClass}
              >
                <option value="load">{settings.sceneTriggerLoad}</option>
                <option value="viewport">{settings.sceneTriggerViewport}</option>
              </select>
            </Field>
          </>
        ) : null}

        {/* B1 — full-bleed section background image. */}
        <Field label={settings.bgImageLabel}>
          <input
            type="text"
            value={section.settings.backgroundImage ?? ""}
            onChange={(event) =>
              onSectionSettingsChange(section.id, {
                backgroundImage: event.target.value || undefined,
              })
            }
            className={selectClass}
            dir="ltr"
            placeholder={settings.bgImagePlaceholder}
          />
        </Field>
        {/* M3 — Ken Burns drift on the background image (pure CSS, zero-JS). */}
        {section.settings.backgroundImage ? (
          <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-600">
            <input
              type="checkbox"
              checked={section.settings.backgroundKenBurns === true}
              onChange={(event) =>
                onSectionSettingsChange(section.id, {
                  backgroundKenBurns: event.target.checked || undefined,
                })
              }
            />
            {settings.bgKenBurnsLabel}
          </label>
        ) : null}
        {(section.settings.backgroundImage || section.settings.backgroundVideo) ? (
          <Field label={settings.bgOverlayLabel}>
            <input
              type="number"
              min={0}
              max={0.85}
              step={0.05}
              value={section.settings.backgroundOverlay ?? 0}
              onChange={(event) =>
                onSectionSettingsChange(section.id, {
                  backgroundOverlay: Number(event.target.value),
                })
              }
              className={selectClass}
            />
          </Field>
        ) : null}

        {/* B1 — full-bleed section background video (zero-JS native autoplay). */}
        <Field label={settings.bgVideoLabel}>
          <input
            type="text"
            value={section.settings.backgroundVideo ?? ""}
            onChange={(event) =>
              onSectionSettingsChange(section.id, {
                backgroundVideo: event.target.value || undefined,
              })
            }
            className={selectClass}
            dir="ltr"
            placeholder={settings.bgVideoPlaceholder}
          />
        </Field>

        {/* B1 — section gradient background (applies when no image/video). */}
        <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-600">
          <input
            type="checkbox"
            checked={!!section.settings.backgroundGradient}
            onChange={(e) =>
              onSectionSettingsChange(section.id, {
                backgroundGradient: e.target.checked
                  ? makeSectionGradient("#2563eb", "#f97316", 135)
                  : undefined,
              })
            }
          />
          {grad.gradientEnable}
        </label>
        {section.settings.backgroundGradient ? (
          <div className="grid gap-2 md:grid-cols-2">
            {/* B1 — gradient geometry: linear (angle) or radial (centred). */}
            <Field label={grad.gradientType}>
              <select
                value={gType(section.settings.backgroundGradient)}
                onChange={(e) => {
                  const g = section.settings.backgroundGradient!;
                  onSectionSettingsChange(section.id, {
                    backgroundGradient: makeSectionGradient(gStart(g), gEnd(g), g.angle, g.animated, gradientHasMid(g) ? gMid(g) : undefined, e.target.value as DesignGradientType),
                  });
                }}
                className={selectClass}
              >
                {DESIGN_GRADIENT_TYPES.map((ty) => (
                  <option key={ty} value={ty}>
                    {grad.gradientTypes[ty]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={grad.gradientStartColor}>
              <input
                type="color"
                value={gStart(section.settings.backgroundGradient)}
                onChange={(e) => {
                  const g = section.settings.backgroundGradient!;
                  onSectionSettingsChange(section.id, {
                    backgroundGradient: makeSectionGradient(e.target.value, gEnd(g), g.angle, g.animated, gradientHasMid(g) ? gMid(g) : undefined, gType(g)),
                  });
                }}
                className={selectClass}
              />
            </Field>
            <Field label={grad.gradientEndColor}>
              <input
                type="color"
                value={gEnd(section.settings.backgroundGradient)}
                onChange={(e) => {
                  const g = section.settings.backgroundGradient!;
                  onSectionSettingsChange(section.id, {
                    backgroundGradient: makeSectionGradient(gStart(g), e.target.value, g.angle, g.animated, gradientHasMid(g) ? gMid(g) : undefined, gType(g)),
                  });
                }}
                className={selectClass}
              />
            </Field>
            {/* B1 — optional middle stop (the model already supports 2–3 stops). */}
            <label className="flex items-center gap-2 text-[11px] text-zinc-600">
              <input
                type="checkbox"
                checked={gradientHasMid(section.settings.backgroundGradient)}
                onChange={(e) => {
                  const g = section.settings.backgroundGradient!;
                  onSectionSettingsChange(section.id, {
                    backgroundGradient: makeSectionGradient(gStart(g), gEnd(g), g.angle, g.animated, e.target.checked ? gMid(g) : undefined, gType(g)),
                  });
                }}
              />
              {grad.gradientMiddleStop}
            </label>
            {gradientHasMid(section.settings.backgroundGradient) ? (
              <Field label={grad.gradientMiddleColor}>
                <input
                  type="color"
                  value={gMid(section.settings.backgroundGradient)}
                  onChange={(e) => {
                    const g = section.settings.backgroundGradient!;
                    onSectionSettingsChange(section.id, {
                      backgroundGradient: makeSectionGradient(gStart(g), gEnd(g), g.angle, g.animated, e.target.value, gType(g)),
                    });
                  }}
                  className={selectClass}
                />
              </Field>
            ) : null}
            {/* Angle only applies to a linear gradient. */}
            {gType(section.settings.backgroundGradient) !== "radial" ? (
              <Field label={grad.gradientAngle}>
                <input
                  type="number"
                  min={0}
                  max={360}
                  step={5}
                  value={section.settings.backgroundGradient.angle}
                  onChange={(e) => {
                    const g = section.settings.backgroundGradient!;
                    onSectionSettingsChange(section.id, {
                      backgroundGradient: makeSectionGradient(gStart(g), gEnd(g), Number(e.target.value), g.animated, gradientHasMid(g) ? gMid(g) : undefined, gType(g)),
                    });
                  }}
                  className={selectClass}
                  dir="ltr"
                />
              </Field>
            ) : null}
            <label className="flex items-center gap-2 text-[11px] text-zinc-600">
              <input
                type="checkbox"
                checked={!!section.settings.backgroundGradient.animated}
                onChange={(e) => {
                  const g = section.settings.backgroundGradient!;
                  onSectionSettingsChange(section.id, {
                    backgroundGradient: makeSectionGradient(gStart(g), gEnd(g), g.angle, e.target.checked, gradientHasMid(g) ? gMid(g) : undefined, gType(g)),
                  });
                }}
              />
              {grad.gradientAnimated}
            </label>
          </div>
        ) : null}
      </div>

      {section.widgets.length === 0 ? (
        <p className="mb-3 text-sm text-zinc-400">{t.noWidgets}</p>
      ) : (
        <ul className="mb-4 space-y-2">
          {section.widgets.map((widget, index) => (
            <WidgetEditorPanel
              key={widget.id}
              widget={widget}
              index={index}
              isExpanded={expandedWidgets.has(widget.id)}
              desktopPlacement={
                section.layouts.desktop?.find((p) => p.widgetId === widget.id) ??
                null
              }
              widgetLabel={WIDGET_LABELS[widget.type]}
              onToggleExpanded={() => onToggleWidget(widget.id)}
              onRemove={() => onRemoveWidget(widget.id)}
              onPropsChange={(nextProps) =>
                onWidgetPropsChange(widget.id, nextProps)
              }
              onPlacementChange={(nextPlacement) =>
                onWidgetPlacementChange(widget.id, nextPlacement)
              }
            />
          ))}
        </ul>
      )}

      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
          {t.addWidgetLabel}
        </p>
        <div className="flex flex-wrap gap-2">
          {WIDGET_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => onAddWidget(section.id, type)}
              className="rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-500 hover:bg-zinc-50"
            >
              + {WIDGET_LABELS[type]}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
