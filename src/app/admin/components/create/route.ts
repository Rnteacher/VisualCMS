import {
  createReusableComponent,
  listReusableComponents,
} from "@/lib/cms/reusable-components";
import {
  createDefaultGridSection,
  createDefaultHeaderSections,
  createDefaultFooterSections,
  createDefaultHeroSections,
  createDefaultCtaSections,
  createDefaultCardSections,
} from "@/lib/grid-cms/defaults";
import { he } from "@/lib/i18n/he";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

type CreateComponentBody = {
  kind?: string;
};

/**
 * Creates a new draft reusable component with a safe, complete default layout,
 * then returns its id so the client can open it in the unified editor. With
 * `kind=header`, this same route creates a reusable-component-backed Header
 * unit (`category: "header"`). With `kind=footer`, it creates a Footer unit
 * (`category: "footer"`). With `kind=hero`, it creates a Hero unit
 * (`category: "hero"`). With `kind=cta`, it creates a CTA unit
 * (`category: "cta"`). With `kind=card`, it creates a Card source unit
 * (`category: "card"`). Writes only to `reusable_components`.
 */
export async function POST(request: Request) {
  const siteSlug = await getActiveAdminSiteSlug();
  const url = new URL(request.url);
  let body: CreateComponentBody = {};

  if (request.headers.get("content-type")?.includes("application/json")) {
    try {
      body = (await request.json()) as CreateComponentBody;
    } catch {
      return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
    }
  }

  const kind = body.kind ?? url.searchParams.get("kind");
  const isHeader = kind === "header";
  const isFooter = kind === "footer";
  const isHero = kind === "hero";
  const isCta = kind === "cta";
  const isCard = kind === "card";
  const baseName = isHeader
    ? he.admin.designUnits.defaultHeaderName
    : isFooter
      ? he.admin.designUnits.defaultFooterName
      : isHero
        ? he.admin.designUnits.defaultHeroName
        : isCta
          ? he.admin.designUnits.defaultCtaName
          : isCard
            ? he.admin.designUnits.defaultCardName
            : he.admin.designUnits.defaultComponentName;
  const category = isHeader
    ? "header"
    : isFooter
      ? "footer"
      : isHero
        ? "hero"
        : isCta
          ? "cta"
          : isCard
            ? "card"
            : "general";
  const layout = isHeader
    ? createDefaultHeaderSections()
    : isFooter
      ? createDefaultFooterSections()
      : isHero
        ? createDefaultHeroSections()
        : isCta
          ? createDefaultCtaSections()
          : isCard
            ? createDefaultCardSections()
            : [createDefaultGridSection()];

  // Numbered fallback so repeated "create" actions don't all share one name.
  let name: string = baseName;
  const existing = await listReusableComponents({
    siteSlug,
    includeArchived: true,
  });
  if (existing.ok) {
    const names = new Set(existing.components.map((component) => component.name));
    if (names.has(name)) {
      let index = 2;
      while (names.has(`${baseName} ${index}`)) index += 1;
      name = `${baseName} ${index}`;
    }
  }

  const result = await createReusableComponent({
    siteSlug,
    name,
    category,
    layout,
  });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json({ ok: true, componentId: result.component.id });
}
