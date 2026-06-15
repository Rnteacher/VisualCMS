import { updateSitePrimaryColor } from "@/lib/cms/site-theme-actions";
import { getActiveProjectSlug } from "@/lib/cms/active-project";

type PrimaryColorUpdateBody = {
  primaryColor?: unknown;
};

export async function POST(request: Request) {
  let body: PrimaryColorUpdateBody;

  try {
    body = (await request.json()) as PrimaryColorUpdateBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  if (typeof body.primaryColor !== "string") {
    return Response.json(
      { ok: false, error: "invalid_primary_color" },
      { status: 400 },
    );
  }

  const result = await updateSitePrimaryColor({
    siteSlug: getActiveProjectSlug(),
    primaryColor: body.primaryColor,
  });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json(result);
}
