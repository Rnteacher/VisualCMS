"use client";

import type {
  GridSection,
  GridSectionSettings,
  WidgetPlacement,
  WidgetType,
} from "@/lib/grid-cms/schema";
import type { WidgetPartialProps } from "@/lib/grid-cms/editor-utils";
import { he } from "@/lib/i18n/he";
import { WidgetEditorPanel } from "./WidgetEditorPanel";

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
