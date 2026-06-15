/**
 * FrameWidget — public renderer for the `frame` Container Widget (W1).
 *
 * A single decorative panel: the panel's nested `sections` render through the
 * SAME `SectionRenderer` used everywhere (canonical CSS Grid, RGL-free), wrapped
 * in a curated skin class (`vc-frame vc-frame-<variant>`) defined in globals.css.
 * Pure HTML + CSS — ZERO client JS, no arbitrary CSS (the variant is an
 * allowlisted token). Theme-token aware.
 *
 * Defensive: props are normalized first (`normalizeFrameProps`), which forces a
 * single panel, strips raw RGL keys, and drops disallowed nested widget types
 * (incl. nested containers) — so this renderer can never recurse.
 */

import type { MediaAssetMap } from "@/lib/media/media-assets";
import type { FrameWidgetProps } from "@/lib/grid-cms/schema";
import { normalizeFrameProps } from "@/lib/grid-cms/container-widgets";
import { SectionRenderer } from "../SectionRenderer";

export function FrameWidget({
  props,
  mediaAssets,
}: {
  props: FrameWidgetProps;
  mediaAssets?: MediaAssetMap;
}) {
  const normalized = normalizeFrameProps(props);
  const panel = normalized.panels[0];
  if (!panel) return null;

  return (
    <div
      data-widget="frame"
      data-frame-variant={normalized.variant}
      className={`vc-frame vc-frame-${normalized.variant}`}
    >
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
  );
}
