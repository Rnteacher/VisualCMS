import { updateSiteSurfaceColor } from "@/lib/cms/site-theme-actions";
import { getActiveProjectSlug } from "@/lib/cms/active-project";

type SurfaceColorUpdateBody = {
  surfaceColor?: unknown;
};

export async function POST(request: Request) {
  let body: SurfaceColorUpdateBody;

  try {
    body = (await request.json()) as SurfaceColorUpdateBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  if (typeof body.surfaceColor !== "string") {
    return Response.json(
      { ok: false, error: "invalid_surface_color" },
      { status: 400 },
    );
  }

  const result = await updateSiteSurfaceColor({
    siteSlug: getActiveProjectSlug(),
    surfaceColor: body.surfaceColor,
  });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json(result);
}
