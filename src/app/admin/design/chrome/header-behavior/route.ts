import { updateSiteHeaderBehavior } from "@/lib/cms/site-theme-actions";
import { getActiveProjectSlug } from "@/lib/cms/active-project";

type HeaderBehaviorUpdateBody = {
  headerBehavior?: unknown;
};

export async function POST(request: Request) {
  let body: HeaderBehaviorUpdateBody;

  try {
    body = (await request.json()) as HeaderBehaviorUpdateBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  if (typeof body.headerBehavior !== "string") {
    return Response.json(
      { ok: false, error: "invalid_header_behavior" },
      { status: 400 },
    );
  }

  const result = await updateSiteHeaderBehavior({
    siteSlug: getActiveProjectSlug(),
    headerBehavior: body.headerBehavior,
  });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json(result);
}
