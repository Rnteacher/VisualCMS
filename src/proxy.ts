import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

const LOCAL_APP_ORIGIN = "http://localhost:3000";

function getCanonicalAppOrigin(request: NextRequest) {
  const requestOrigin = request.nextUrl.origin;

  if (
    request.nextUrl.hostname === "localhost" ||
    request.nextUrl.hostname === "127.0.0.1"
  ) {
    return LOCAL_APP_ORIGIN;
  }

  return requestOrigin;
}

function redirectToAppPath(path: string, request: NextRequest) {
  const url = new URL(path, getCanonicalAppOrigin(request));
  return new NextResponse(null, {
    status: 307,
    headers: {
      Location: url.toString(),
    },
  });
}

/**
 * Next.js 16 proxy (replaces middleware.ts).
 * Protects /admin/** routes. Unauthenticated users are redirected to /admin/login.
 * Authenticated users visiting /admin/login are redirected to /admin.
 * Does not protect /auth/callback or static assets.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!supabaseUrl || !supabaseKey) {
    if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
      return redirectToAppPath("/admin/login", request);
    }
    return NextResponse.next();
  }

  const response = NextResponse.next({
    request: { headers: request.headers },
  });

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value, options }) => {
          request.cookies.set(name, value);
          response.cookies.set(name, value, options);
        });
        Object.entries(headers).forEach(([key, value]) => {
          response.headers.set(key, value);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isLoginPage = pathname === "/admin/login";

  if (!isLoginPage && !user) {
    return redirectToAppPath("/admin/login", request);
  }

  if (isLoginPage && user) {
    return redirectToAppPath("/admin", request);
  }

  return response;
}

export const config = {
  matcher: ["/admin/:path*"],
};
