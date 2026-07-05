import { updateSiteTypographyFonts } from "@/lib/cms/site-theme-actions";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

type TypographyFontsUpdateBody = {
  headingFontFamily?: unknown;
  bodyFontFamily?: unknown;
};

export async function POST(request: Request) {
  let body: TypographyFontsUpdateBody;

  try {
    body = (await request.json()) as TypographyFontsUpdateBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  if (typeof body.headingFontFamily !== "string") {
    return Response.json(
      { ok: false, error: "invalid_font_family" },
      { status: 400 },
    );
  }

  if (typeof body.bodyFontFamily !== "string") {
    return Response.json(
      { ok: false, error: "invalid_font_family" },
      { status: 400 },
    );
  }

  const result = await updateSiteTypographyFonts({
    siteSlug: (await getActiveAdminSiteSlug()),
    headingFontFamily: body.headingFontFamily,
    bodyFontFamily: body.bodyFontFamily,
  });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json(result);
}
