import { updateSiteSecondaryColor } from "@/lib/cms/site-theme-actions";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

type SecondaryColorUpdateBody = {
  secondaryColor?: unknown;
};

export async function POST(request: Request) {
  let body: SecondaryColorUpdateBody;

  try {
    body = (await request.json()) as SecondaryColorUpdateBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  if (typeof body.secondaryColor !== "string") {
    return Response.json(
      { ok: false, error: "invalid_secondary_color" },
      { status: 400 },
    );
  }

  const result = await updateSiteSecondaryColor({
    siteSlug: (await getActiveAdminSiteSlug()),
    secondaryColor: body.secondaryColor,
  });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json(result);
}
