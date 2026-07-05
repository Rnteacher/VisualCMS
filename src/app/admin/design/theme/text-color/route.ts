import { updateSiteTextColor } from "@/lib/cms/site-theme-actions";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

type TextColorUpdateBody = {
  textColor?: unknown;
};

export async function POST(request: Request) {
  let body: TextColorUpdateBody;

  try {
    body = (await request.json()) as TextColorUpdateBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  if (typeof body.textColor !== "string") {
    return Response.json(
      { ok: false, error: "invalid_text_color" },
      { status: 400 },
    );
  }

  const result = await updateSiteTextColor({
    siteSlug: (await getActiveAdminSiteSlug()),
    textColor: body.textColor,
  });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json(result);
}
