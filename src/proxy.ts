import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { authCookieOptions, hasAuthCookie } from "@/auth/cookies";
import { readAuthEnv } from "@/auth/env";
import { negotiateLocale } from "@/i18n/negotiate";

/**
 * The bare address of the site has no page of its own: it sends the visitor
 * to the German pages when the browser prefers German and to the English
 * ones otherwise. No cookie is read or set, so the answer depends on the
 * Accept-Language header alone, and the response says so (Vary) to caches.
 */
function redirectToLocale(request: NextRequest): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = `/${negotiateLocale(request.headers.get("accept-language"))}`;
  const response = NextResponse.redirect(url, 307);
  response.headers.set("Vary", "Accept-Language");
  response.headers.set("Cache-Control", "private, no-cache, no-store, max-age=0");
  return response;
}

/**
 * Sends the bare address to a locale, and keeps a signed-in visitor's
 * session fresh. A session's access token lasts
 * about an hour; when it has run out, the auth service issues a new one for
 * the refresh token, and the new pair has to reach both the page that renders
 * next (through the request) and the browser (through the response). A page
 * cannot set cookies, so this happens here, before it renders.
 *
 * This only refreshes. Whether a visitor may see a page is decided where the
 * data is read (requireUser, requireAdmin, row-level security), never here.
 */
export async function proxy(request: NextRequest): Promise<NextResponse> {
  if (request.nextUrl.pathname === "/") {
    return redirectToLocale(request);
  }

  let response = NextResponse.next({ request });

  const env = readAuthEnv();
  if (env === null || !hasAuthCookie(request.cookies.getAll())) {
    return response;
  }

  const supabase = createServerClient(env.url, env.anonKey, {
    cookieOptions: authCookieOptions(),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list, headers) {
        for (const { name, value } of list) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) {
          response.cookies.set(name, value, options);
        }
        // A response that sets a session must never be kept by a shared cache.
        for (const [name, value] of Object.entries(headers)) {
          response.headers.set(name, value);
        }
      },
    },
  });

  try {
    // Reads the session and refreshes it when the access token has expired.
    await supabase.auth.getClaims();
  } catch {
    // The auth service could not be reached: the page decides what to show.
  }
  return response;
}

// The bare address, and the pages and routes that read a session (the
// outbound-link redirect reads it to note who followed a link). The public
// pages stay prerendered and are served without running this.
export const config = {
  matcher: [
    "/",
    "/:locale/account/:path*",
    "/:locale/sign-in",
    "/:locale/sign-up",
    "/:locale/forgot-password",
    "/:locale/reset-password",
    "/:locale/tools/:path*",
    "/:locale/admin/:path*",
    "/api/:path*",
    "/auth/:path*",
    "/go/:path*",
  ],
};
