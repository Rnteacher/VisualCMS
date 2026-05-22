import { publishPage } from "@/lib/cms/admin-page-actions";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ pageId: string }> },
) {
  const { pageId } = await params;

  const result = await publishPage({ pageId });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json(result);
}
