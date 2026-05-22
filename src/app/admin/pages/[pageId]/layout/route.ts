import { updatePageLayoutDraft } from "@/lib/cms/admin-page-actions";

type LayoutUpdateBody = {
  layout?: unknown;
};

export async function POST(
  request: Request,
  { params }: { params: Promise<{ pageId: string }> },
) {
  const { pageId } = await params;

  let body: LayoutUpdateBody;

  try {
    body = (await request.json()) as LayoutUpdateBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  const result = await updatePageLayoutDraft({
    pageId,
    layout: body.layout,
  });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json(result);
}
