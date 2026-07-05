/**
 * FormContainerWidget — public renderer for the Form v2 `formContainer` (Phase F).
 *
 * Emits exactly ONE native `<form>` and renders its nested panel `sections`
 * through the SAME `SectionRenderer` used everywhere (canonical CSS Grid,
 * RGL-free). Field widgets placed anywhere in those sections become the form's
 * inputs. Pure HTML + CSS, ZERO client JS — a real submit target that works with
 * scripting off.
 *
 * Submission: on a public page (pageId present) the form POSTs to
 * `/api/forms/submit` and stamps its identity — hidden `form_id` (+ `page_id`,
 * `widget_id`) — so the server can re-enumerate the authoritative field schema
 * from the PUBLISHED layout ("trust the layout, not the request"). The submit
 * ROUTE wiring + persistence is a follow-on slice; the markup is complete here.
 *
 * Defensive: props are normalized first (single panel + guaranteed formId).
 */

import { he } from "@/lib/i18n/he";
import type { MediaAssetMap } from "@/lib/media/media-assets";
import { normalizeFormContainerProps, type FormContainerWidgetProps } from "@/lib/grid-cms/form-v2";
import type { ContainerPanel, GridSection } from "@/lib/grid-cms/schema";
import { SectionRenderer } from "../SectionRenderer";

const formT = he.admin.pages.detail.structuredEditor.widgetEditor.form;
const submitStyle = { backgroundColor: "var(--cms-color-primary, #2563eb)", color: "#ffffff" };

/** True when a submit field widget exists anywhere in the panels' sections. */
function hasSubmitControl(panels: ContainerPanel[]): boolean {
  const scan = (section: GridSection, depth: number): boolean => {
    if (depth > 8) return false;
    for (const w of section.widgets ?? []) {
      if (w.type === "formField" && (w.props as { fieldType?: string })?.fieldType === "submit") {
        return true;
      }
      const nested = (w.props as { panels?: ContainerPanel[] } | undefined)?.panels;
      if (Array.isArray(nested)) {
        for (const p of nested) for (const s of p.sections ?? []) if (scan(s, depth + 1)) return true;
      }
    }
    return false;
  };
  for (const panel of panels) for (const s of panel.sections) if (scan(s, 0)) return true;
  return false;
}

export function FormContainerWidget({
  props,
  pageId,
  widgetId,
  mediaAssets,
}: {
  props: FormContainerWidgetProps;
  /** Present only on public pages — enables first-party submission capture. */
  pageId?: string;
  widgetId?: string;
  mediaAssets?: MediaAssetMap;
}) {
  const normalized = normalizeFormContainerProps(props);
  const panel = normalized.panels[0];
  if (!panel) return null;

  const storeFirstParty = Boolean(pageId) && Boolean(widgetId);
  const needsFallbackSubmit = !hasSubmitControl(normalized.panels);

  return (
    <form
      dir="rtl"
      data-widget="form-container"
      data-widget-type="formContainer"
      data-form-id={normalized.formId}
      className="flex flex-col gap-4"
      method="post"
      {...(storeFirstParty ? { action: "/api/forms/submit" } : {})}
    >
      {/* v2 submit identity — the server re-validates against the PUBLISHED
          layout's authoritative field schema (enumerated by form_id). */}
      <input type="hidden" name="form_id" value={normalized.formId} />
      {storeFirstParty ? (
        <>
          <input type="hidden" name="page_id" value={pageId} />
          <input type="hidden" name="widget_id" value={widgetId} />
        </>
      ) : null}

      {panel.sections.map((section) => (
        <SectionRenderer
          key={section.id}
          section={section}
          mediaAssets={mediaAssets}
          reusableComponents={{}}
          depth={1}
        />
      ))}

      {/* Guarantee the form is submittable even if the author didn't place a
          submit field widget. */}
      {needsFallbackSubmit ? (
        <button
          type="submit"
          data-form-submit=""
          className="inline-flex items-center justify-center self-start rounded-md px-5 py-2.5 text-sm font-semibold transition-opacity hover:opacity-90"
          style={submitStyle}
        >
          {formT.defaultSubmitLabel}
        </button>
      ) : null}
    </form>
  );
}
