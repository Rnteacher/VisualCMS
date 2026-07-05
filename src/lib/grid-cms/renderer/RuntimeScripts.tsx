/**
 * RuntimeScripts — the gated public-runtime <script> tags for a set of sections.
 *
 * Extracted from GridPageRenderer (M1b) so the multi-canvas `GridDocumentRenderer`
 * can do a SINGLE document-level runtime-injection pass over ALL canvases' sections
 * — otherwise each canvas's GridPageRenderer would inject duplicate runtime scripts
 * (double-initialising countdown/carousel/etc.).
 *
 * Each runtime is loaded ONLY when a feature that needs it is present (deep scans),
 * so pages without those features ship zero — or near-zero — public JS.
 */

import type { GridSection } from "@/lib/grid-cms/schema";
import { sectionsNeedAnimationRuntime, sectionsNeedMousefxRuntime } from "@/lib/grid-cms/animation";
import { sectionsHaveViewportScene } from "@/lib/grid-cms/scene-utils";
import { sectionsNeedConditionsRuntime } from "@/lib/grid-cms/conditions";
import { sectionsNeedTableRuntime } from "@/lib/grid-cms/table-utils";
import { sectionsNeedTextfxRuntime } from "@/lib/grid-cms/heading-utils";
import { sectionsNeedFormsRuntime } from "@/lib/grid-cms/form-utils";
import { sectionsNeedCompareRuntime } from "@/lib/grid-cms/imagecompare-utils";
import { sectionsNeedListingRuntime } from "@/lib/grid-cms/listing-utils";
import { sectionsNeedStickyRuntime } from "@/lib/grid-cms/sticky-position";
import { sectionsNeedModalRuntime } from "@/lib/grid-cms/section-overlay";
import { collectContainmentEdgesFromSections } from "@/lib/grid-cms/containment-policy";

export function computeRuntimeNeeds(sections: GridSection[]) {
  const edges = collectContainmentEdgesFromSections(sections);
  return {
    // M2: a viewport-triggered section scene also plays via runtime/animations.js
    // (its widgets carry data-anim-viewport), so it counts toward the gate.
    animation: sectionsNeedAnimationRuntime(sections) || sectionsHaveViewportScene(sections),
    mousefx: sectionsNeedMousefxRuntime(sections),
    countdown: edges.some((e) => e.widgetType === "countdown"),
    conditions: sectionsNeedConditionsRuntime(sections),
    table: sectionsNeedTableRuntime(sections),
    carousel: edges.some((e) => e.widgetType === "carousel"),
    tabs: edges.some((e) => e.widgetType === "tabs"),
    textfx: sectionsNeedTextfxRuntime(sections),
    forms: sectionsNeedFormsRuntime(sections),
    compare: sectionsNeedCompareRuntime(sections),
    listing: sectionsNeedListingRuntime(sections),
    sticky: sectionsNeedStickyRuntime(sections),
    modal: sectionsNeedModalRuntime(sections),
  };
}

export function RuntimeScripts({
  sections,
  extraAnimation = false,
}: {
  sections: GridSection[];
  /**
   * M2: force-load `runtime/animations.js` even when no section needs it — used by
   * the document renderer when a CANVAS (a document-level concern, not in
   * `sections`) has a viewport-triggered entrance.
   */
  extraAnimation?: boolean;
}) {
  const needs = computeRuntimeNeeds(sections);
  return (
    <>
      {needs.animation || extraAnimation ? <script src="/runtime/animations.js" defer /> : null}
      {needs.mousefx ? <script src="/runtime/mousefx.js" defer /> : null}
      {needs.countdown ? <script src="/runtime/countdown.js" defer /> : null}
      {needs.conditions ? <script src="/runtime/conditions.js" defer /> : null}
      {needs.table ? <script src="/runtime/table.js" defer /> : null}
      {needs.carousel ? <script src="/runtime/carousel.js" defer /> : null}
      {needs.tabs ? <script src="/runtime/tabs.js" defer /> : null}
      {needs.textfx ? <script src="/runtime/textfx.js" defer /> : null}
      {needs.forms ? <script src="/runtime/forms.js" defer /> : null}
      {needs.compare ? <script src="/runtime/compare.js" defer /> : null}
      {needs.listing ? <script src="/runtime/listing.js" defer /> : null}
      {needs.sticky ? <script src="/runtime/sticky.js" defer /> : null}
      {needs.modal ? <script src="/runtime/modal.js" defer /> : null}
    </>
  );
}
