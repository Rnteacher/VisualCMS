import { updateSiteMutedTextColor } from "@/lib/cms/site-theme-actions";
import { getActiveAdminSiteSlug } from "@/lib/cms/active-admin-project";

type MutedTextColorUpdateBody = {
  mutedTextColor?: unknown;
};

export async function POST(request: Request) {
  let body: MutedTextColorUpdateBody;

  try {
    body = (await request.json()) as MutedTextColorUpdateBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  if (typeof body.mutedTextColor !== "string") {
    return Response.json(
      { ok: false, error: "invalid_muted_text_color" },
      { status: 400 },
    );
  }

  const result = await updateSiteMutedTextColor({
    siteSlug: (await getActiveAdminSiteSlug()),
    mutedTextColor: body.mutedTextColor,
  });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json(result);
}
