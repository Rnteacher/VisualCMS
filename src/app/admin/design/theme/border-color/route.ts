import { updateSiteBorderColor } from "@/lib/cms/site-theme-actions";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

type BorderColorUpdateBody = {
  borderColor?: unknown;
};

export async function POST(request: Request) {
  let body: BorderColorUpdateBody;

  try {
    body = (await request.json()) as BorderColorUpdateBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  if (typeof body.borderColor !== "string") {
    return Response.json(
      { ok: false, error: "invalid_border_color" },
      { status: 400 },
    );
  }

  const result = await updateSiteBorderColor({
    siteSlug: (await getActiveAdminSiteSlug()),
    borderColor: body.borderColor,
  });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json(result);
}
