import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

/**
 * Auth callback route — exchanges the OAuth code for a Supabase session.
 *
 * Flow:
 * 1. Google redirects to Supabase auth server after OAuth consent.
 * 2. Supabase redirects here with a short-lived `code` in the URL.
 * 3. We exchange the code for a session and write it to cookies.
 * 4. We redirect the user to `next` (default: /admin).
 *
 * The `next` param is validated to be an internal path only.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/admin";

  // Validate `next` is a safe internal relative path
  const safeNext =
    next.startsWith("/") && !next.startsWith("//") ? next : "/admin";

  if (!code) {
    // No code — redirect to login with error
    return NextResponse.redirect(
      new URL("/admin/login?error=missing_code", origin)
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.redirect(
      new URL("/admin/login?error=config_error", origin)
    );
  }

  // Build the redirect response first so we can write cookies onto it
  const redirectResponse = NextResponse.redirect(new URL(safeNext, origin));

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        // Write new session cookies to the redirect response
        cookiesToSet.forEach(({ name, value, options }) => {
          redirectResponse.cookies.set(name, value, options);
        });
        // Apply cache-control headers (prevents CDN caching of auth responses)
        Object.entries(headers).forEach(([key, value]) => {
          redirectResponse.headers.set(key, value);
        });
      },
    },
  });

  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    console.error("[auth/callback] exchangeCodeForSession error:", error.message);
    return NextResponse.redirect(
      new URL("/admin/login?error=auth_failed", origin)
    );
  }

  return redirectResponse;
}
