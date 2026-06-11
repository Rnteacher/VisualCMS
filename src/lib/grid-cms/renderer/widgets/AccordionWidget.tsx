/**
 * AccordionWidget — public renderer for the `accordion` Container Widget (X7L-C).
 *
 * RGL-free and JS-free. Each panel is a native `<details>`/`<summary>`, which
 * provides accessibility and keyboard support with no client island. Each
 * panel's nested `sections` render through the SAME public `SectionRenderer`
 * used for top-level sections (canonical CSS Grid). `behavior: "single"` uses the
 * native `details name` grouping (one-open) where supported, degrading to
 * independent panels otherwise; `behavior: "multiple"` leaves panels independent.
 * `initiallyOpen` maps to the `open` attribute; if no panel is marked open, the
 * first panel opens by default so the published accordion shows content.
 *
 * Defensive: props are normalized first (`normalizeAccordionProps`), which
 * repairs malformed/empty panels, strips raw RGL keys, drops disallowed nested
 * widget types (incl. nested containers), and defaults behavior — so this
 * renderer can never recurse and never emits editor-only markup.
 */

import type { MediaAssetMap } from "@/lib/media/media-assets";
import type { AccordionWidgetProps } from "@/lib/grid-cms/schema";
import { normalizeAccordionProps } from "@/lib/grid-cms/container-widgets";
import { SectionRenderer } from "../SectionRenderer";

export function AccordionWidget({
  props,
  mediaAssets,
}: {
  props: AccordionWidgetProps;
  mediaAssets?: MediaAssetMap;
}) {
  const normalized = normalizeAccordionProps(props);
  const baseId = `accordion-${normalized.panels[0]?.id ?? "x"}`;
  // "single" → native one-open grouping via a shared name; "multiple" → none.
  const groupName = normalized.behavior === "single" ? baseId : undefined;
  const anyOpen = normalized.panels.some((p) => p.initiallyOpen);

  return (
    <div data-widget="accordion" dir="rtl" className="flex flex-col gap-2">
      {normalized.panels.map((panel, index) => {
        const open = panel.initiallyOpen ?? (!anyOpen && index === 0);
        return (
          <details
            key={panel.id}
            id={`${baseId}-panel-${panel.id}`}
            name={groupName}
            open={open}
            className="overflow-hidden rounded-md border border-[var(--cms-color-border,#e5e7eb)]"
          >
            <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-[var(--cms-color-text,#0f172a)]">
              {panel.title}
            </summary>
            <div className="border-t border-[var(--cms-color-border,#e5e7eb)] px-1 py-2">
              {panel.sections.map((section) => (
                <SectionRenderer
                  key={section.id}
                  section={section}
                  mediaAssets={mediaAssets}
                  reusableComponents={{}}
                  depth={1}
                />
              ))}
            </div>
          </details>
        );
      })}
    </div>
  );
}
