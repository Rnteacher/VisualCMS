import type { GridSection } from "@/lib/grid-cms/schema";
import { he } from "@/lib/i18n/he";

type Props = {
  sections: GridSection[];
  selectedSectionId: string | null;
  selectedWidgetId: string | null;
  onSelectSection: (sectionId: string) => void;
  onSelectWidget: (sectionId: string, widgetId: string) => void;
};

function getShortId(id: string) {
  return id.substring(Math.max(0, id.length - 6));
}

export function EditorNavigatorPanel({
  sections,
  selectedSectionId,
  selectedWidgetId,
  onSelectSection,
  onSelectWidget,
}: Props) {
  const t = he.admin.pages.detail.fullScreenEditor.navigator;
  const visualEditorT = he.admin.pages.detail.visualEditor;
  const widgetLabels = he.admin.pages.detail.structuredEditor.widgetLabels;

  return (
    <div className="border-t border-zinc-200 pt-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-zinc-950">{t.title}</h2>
        <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-xs font-medium text-zinc-500">
          {sections.length}
        </span>
      </div>

      {sections.length === 0 ? (
        <p className="mt-3 rounded-md border border-dashed border-zinc-300 bg-zinc-50 px-3 py-4 text-sm leading-6 text-zinc-500">
          {t.noSections}
        </p>
      ) : (
        <div className="mt-3 space-y-2">
          {sections.map((section, sectionIndex) => {
            const isSelectedSection = selectedSectionId === section.id;
            const hasSelectedWidget = section.widgets.some(
              (widget) => widget.id === selectedWidgetId,
            );

            return (
              <div
                key={section.id}
                className={`rounded-md border bg-white ${
                  isSelectedSection
                    ? "border-sky-300"
                    : "border-zinc-200"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectSection(section.id)}
                  className={`flex w-full items-center justify-between gap-2 rounded-t-md px-3 py-2 text-right text-sm transition-colors ${
                    isSelectedSection && !hasSelectedWidget
                      ? "bg-sky-50 font-semibold text-sky-800"
                      : isSelectedSection
                        ? "bg-zinc-50 font-semibold text-zinc-900"
                        : "text-zinc-800 hover:bg-zinc-50"
                  }`}
                >
                  <span>
                    {visualEditorT.sectionLabel} {sectionIndex + 1}
                  </span>
                  <span className="text-xs font-normal text-zinc-400">
                    {section.widgets.length} {t.widgetsCountSuffix}
                  </span>
                </button>

                {section.widgets.length > 0 ? (
                  <div className="border-t border-zinc-100 py-1">
                    {section.widgets.map((widget) => {
                      const isSelectedWidget = selectedWidgetId === widget.id;

                      return (
                        <button
                          key={widget.id}
                          type="button"
                          onClick={() => onSelectWidget(section.id, widget.id)}
                          className={`flex w-full items-center justify-between gap-2 px-3 py-1.5 text-right text-xs transition-colors ${
                            isSelectedWidget
                              ? "bg-sky-100 font-semibold text-sky-900"
                              : "text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
                          }`}
                        >
                          <span>{widgetLabels[widget.type]}</span>
                          <span dir="ltr" className="font-mono text-zinc-400">
                            {t.widgetIdPrefix}
                            {getShortId(widget.id)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="border-t border-zinc-100 px-3 py-2 text-xs text-zinc-400">
                    {t.noWidgets}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
