import { updateSiteAccentColor } from "@/lib/cms/site-theme-actions";

type AccentColorUpdateBody = {
  accentColor?: unknown;
};

export async function POST(request: Request) {
  let body: AccentColorUpdateBody;

  try {
    body = (await request.json()) as AccentColorUpdateBody;
  } catch {
    return Response.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }

  if (typeof body.accentColor !== "string") {
    return Response.json(
      { ok: false, error: "invalid_accent_color" },
      { status: 400 },
    );
  }

  const result = await updateSiteAccentColor({
    siteSlug: "local-site",
    accentColor: body.accentColor,
  });

  if (!result.ok) {
    return Response.json(result, { status: 400 });
  }

  return Response.json(result);
}
