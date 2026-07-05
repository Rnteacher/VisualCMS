import { updateSiteBackgroundColor } from "@/lib/cms/site-theme-actions";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

type BackgroundColorUpdateBody = {
  backgroundColor?: unknown;
};

export async function POST(request: Request) {
  let body: BackgroundColorUpdateBody;

  try {
    body = (await request.json()) as BackgroundColorUpdateBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  if (typeof body.backgroundColor !== "string") {
    return Response.json(
      { ok: false, error: "invalid_background_color" },
      { status: 400 },
    );
  }

  const result = await updateSiteBackgroundColor({
    siteSlug: (await getActiveAdminSiteSlug()),
    backgroundColor: body.backgroundColor,
  });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json(result);
}
