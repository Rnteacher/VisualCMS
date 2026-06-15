/**
 * PublicPageComposition — the SYNC render tree for a resolved public page
 * (Phase P1/P2). Takes already-resolved data (no DB/async) so it can be turned
 * into framework-free HTML by `renderToStaticMarkup` (the P2 static export) AND
 * rendered by the SSR `PublicPageView` — guaranteeing identical markup.
 */

import { ThemeVariables } from "@/components/theme/ThemeVariables";
import { SiteLayoutComposition } from "@/lib/grid-cms/renderer/SiteLayoutComposition";
import type { ResolvedPublicPage } from "@/lib/cms/public-page-render";

export function PublicPageComposition({ resolved }: { resolved: ResolvedPublicPage }) {
  return (
    <ThemeVariables theme={resolved.theme}>
      <main dir="rtl" className="min-h-screen">
        <SiteLayoutComposition
          layout={resolved.renderLayout}
          mediaAssets={resolved.mediaAssets}
          reusableComponents={resolved.reusableComponents}
          headerSections={resolved.headerSections}
          footerSections={resolved.footerSections}
          headerBehavior={resolved.headerBehavior}
          pageId={resolved.pageId}
        />
      </main>
    </ThemeVariables>
  );
}
