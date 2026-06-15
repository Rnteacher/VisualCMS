import { updateSiteGridGap } from "@/lib/cms/site-theme-actions";
import { getActiveProjectSlug } from "@/lib/cms/active-project";

type GridGapUpdateBody = {
  gridGap?: unknown;
};

export async function POST(request: Request) {
  let body: GridGapUpdateBody;

  try {
    body = (await request.json()) as GridGapUpdateBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  if (typeof body.gridGap !== "string") {
    return Response.json(
      { ok: false, error: "invalid_grid_gap" },
      { status: 400 },
    );
  }

  const result = await updateSiteGridGap({
    siteSlug: getActiveProjectSlug(),
    gridGap: body.gridGap,
  });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json(result);
}
