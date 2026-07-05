import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { getRegistrationPolicy } from "@/lib/cms/app-settings";
import { isRegistrationAllowed } from "@/lib/cms/registration-policy";
import { resolveRole, isAdminTier } from "@/lib/cms/roles";
import { OWNER_EMAIL } from "@/lib/cms/account";
import { ensureFirstProject } from "@/lib/cms/projects";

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

  // Registration gate. The owner and existing admin-tier accounts are always
  // allowed (so a policy change can't lock them out); everyone else must pass
  // the owner-controlled registration policy.
  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  const email = user?.email ?? null;

  let storedRole: unknown = undefined;
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    storedRole = profile?.role;
  }

  const role = resolveRole(email, storedRole, OWNER_EMAIL);
  const policy = await getRegistrationPolicy();
  const allowed =
    isAdminTier(role) ||
    isRegistrationAllowed(policy, email, { ownerEmail: OWNER_EMAIL });

  if (!allowed) {
    // Reject: clear the just-issued session cookies and bounce to login.
    const rejectResponse = NextResponse.redirect(
      new URL("/admin/login?error=not_allowed", origin)
    );
    const rejectClient = createServerClient(supabaseUrl, supabaseKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            rejectResponse.cookies.set(name, value, options);
          });
        },
      },
    });
    await rejectClient.auth.signOut();
    return rejectResponse;
  }

  // Auto-provision a workspace on first login (multiple-projects-per-user model).
  // Failure-safe: a provisioning error must never block a valid login.
  if (user) {
    try {
      const fallbackName = (email?.split("@")[0] ?? "").trim() || "My Project";
      await ensureFirstProject(user.id, fallbackName);
    } catch (provisionError) {
      console.error("[auth/callback] ensureFirstProject error:", provisionError);
    }
  }

  return redirectResponse;
}
