import { createPage } from "@/lib/cms/admin-page-actions";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

type CreatePageBody = {
  title?: unknown;
  slug?: unknown;
};

export async function POST(request: Request) {
  let body: CreatePageBody;

  try {
    body = (await request.json()) as CreatePageBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  if (typeof body.title !== "string" || typeof body.slug !== "string") {
    return Response.json(
      { ok: false, error: "invalid_create_page_payload" },
      { status: 400 },
    );
  }

  const result = await createPage({
    siteSlug: await getActiveAdminSiteSlug(),
    title: body.title,
    slug: body.slug,
  });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json(result);
}
