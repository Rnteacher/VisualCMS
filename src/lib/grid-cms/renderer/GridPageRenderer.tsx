import type { MediaAssetMap } from "@/lib/media/media-assets";
import type { ReusableComponentMap } from "@/lib/content-engine/reusable-component-db-types";
import { normalizeGridPageLayout } from "@/lib/grid-cms/validate";
import { SectionRenderer } from "./SectionRenderer";

export function GridPageRenderer({
  layout,
  mediaAssets,
  reusableComponents,
}: {
  layout: unknown;
  mediaAssets?: MediaAssetMap;
  /**
   * Map of resolved reusable components, keyed by component ID.
   * Built by `resolveReusableComponents` in `src/lib/cms/reusable-components.ts`
   * and passed in from the preview page or server route before render.
   * When absent, `componentInstance` widgets render nothing (safe placeholder).
   */
  reusableComponents?: ReusableComponentMap;
}) {
  const normalizedLayout = normalizeGridPageLayout(layout);

  if (normalizedLayout.sections.length === 0) {
    return null;
  }

  return (
    <div className="grid-cms-page">
      {normalizedLayout.sections.map((section) => (
        <SectionRenderer
          key={section.id}
          section={section}
          mediaAssets={mediaAssets}
          reusableComponents={reusableComponents}
        />
      ))}
    </div>
  );
}
