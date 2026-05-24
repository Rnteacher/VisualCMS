import { connection } from "next/server";
import { ThemeVariables } from "@/components/theme/ThemeVariables";
import { getPublishedPageBySlug } from "@/lib/cms/pages";
import { getSiteTheme } from "@/lib/cms/site-theme";
import { resolveMediaAssets } from "@/lib/cms/media-resolve";
import { GridPageRenderer } from "@/lib/grid-cms/renderer/GridPageRenderer";
import { he } from "@/lib/i18n/he";

export default async function PreviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();

  const { slug } = await params;
  const page = await getPublishedPageBySlug("local-site", slug);

  if (!page) {
    return (
      <main dir="rtl" className="mx-auto max-w-3xl px-6 py-16">
        <h1 className="text-3xl font-bold tracking-normal text-neutral-950">
          {he.preview.notFoundTitle}
        </h1>
        <p className="mt-4 text-base leading-7 text-neutral-600">
          {he.preview.notFoundDescription}
        </p>
      </main>
    );
  }

  const [theme, mediaAssets] = await Promise.all([
    getSiteTheme("local-site"),
    resolveMediaAssets(page.layout),
  ]);

  return (
    <ThemeVariables theme={theme}>
      <main dir="rtl" className="min-h-screen bg-white text-neutral-950">
        <header className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
          <h1 className="text-4xl font-bold tracking-normal">{page.title}</h1>
        </header>
        <GridPageRenderer layout={page.layout} mediaAssets={mediaAssets} />
      </main>
    </ThemeVariables>
  );
}
