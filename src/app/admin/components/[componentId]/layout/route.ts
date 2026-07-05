import { updateReusableComponentLayout } from "@/lib/cms/reusable-components";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

type LayoutUpdateBody = {
  layout?: unknown;
  layoutJson?: unknown;
};

export async function POST(
  request: Request,
  { params }: { params: Promise<{ componentId: string }> },
) {
  const { componentId } = await params;

  let body: LayoutUpdateBody;

  try {
    body = (await request.json()) as LayoutUpdateBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const layoutJson = body.layoutJson ?? body.layout;
  if (layoutJson === undefined) {
    return Response.json(
      { ok: false, error: "missing_layout" },
      { status: 400 },
    );
  }

  const result = await updateReusableComponentLayout({
    siteSlug: await getActiveAdminSiteSlug(),
    componentId,
    layoutJson,
  });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json(result);
}
