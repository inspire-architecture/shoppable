import "server-only";
import { isSameOrigin } from "@/auth/same-origin";
import { getAuthGateway } from "@/auth/server";
import { siteConfig } from "@/config/site";
import { isLocale } from "@/i18n/locales";

export const dynamic = "force-dynamic";

/**
 * Signs the visitor out: `POST /auth/sign-out`, sent by the form in the
 * account menu. Only a POST from this site is accepted, so that a link or a
 * form on another site cannot sign someone out. The session cookies are
 * cleared whether or not the auth service could be told.
 */
export async function POST(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) {
    return Response.json(
      { error: "This request did not come from this site." },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  let locale: string = siteConfig.defaultLocale;
  try {
    const value = (await request.formData()).get("locale");
    if (typeof value === "string" && isLocale(value)) {
      locale = value;
    }
  } catch {
    // No readable form: the default locale will do.
  }

  try {
    const gateway = await getAuthGateway();
    await gateway?.signOut();
  } catch {
    // The visitor asked to leave; they are sent on either way.
  }

  return new Response(null, {
    status: 303,
    headers: { Location: `/${locale}/sign-in?notice=signed-out`, "Cache-Control": "private, no-store" },
  });
}

export function GET(): Response {
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}
