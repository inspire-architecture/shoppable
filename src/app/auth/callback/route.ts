import "server-only";
import { cookies } from "next/headers";
import { RETURN_COOKIE } from "@/auth/cookies";
import { type CallbackResult, isEmailLinkType } from "@/auth/gateway";
import { localeOfPath, safeReturnPath } from "@/auth/return-path";
import { getAuthGateway } from "@/auth/server";

export const dynamic = "force-dynamic";

/**
 * A redirect within this site. The address is always a path, written as a
 * relative `Location`, so no host name from the request can end up in it.
 */
function go(path: string): Response {
  return new Response(null, {
    status: 303,
    headers: { Location: path, "Cache-Control": "private, no-store" },
  });
}

/**
 * Where the auth service sends a visitor back to: after sign-in with Google,
 * and from the links in the confirmation and password emails.
 *
 * `?code=…` is exchanged for a session (PKCE; it only works in the browser
 * that started the sign-in). `?token_hash=…&type=…` is the form the email
 * templates in supabase/README.md use, which works in any browser. A password
 * link leads to the new-password page; everything else to the page remembered
 * when sign-in started, read from a cookie and honoured only when it is a path
 * on this site. Nothing from the query string is used as a destination, and
 * no error text from it is ever shown.
 */
export async function GET(request: Request): Promise<Response> {
  const query = new URL(request.url).searchParams;
  const store = await cookies();
  const returnTo = safeReturnPath(store.get(RETURN_COOKIE)?.value ?? null);
  store.delete(RETURN_COOKIE);
  const locale = localeOfPath(returnTo);
  const failed = go(`/${locale}/sign-in?notice=link`);

  const gateway = await getAuthGateway();
  if (gateway === null || query.has("error")) {
    return failed;
  }

  const code = query.get("code");
  const tokenHash = query.get("token_hash");
  const type = query.get("type");
  let result: CallbackResult = { ok: false };
  try {
    if (code) {
      result = await gateway.exchangeCode(code, query.get("sb_flow_id"));
    } else if (tokenHash && isEmailLinkType(type)) {
      result = await gateway.verifyEmailLink(tokenHash, type);
    }
  } catch {
    result = { ok: false };
  }

  if (!result.ok) {
    return failed;
  }
  return go(result.recovery ? `/${locale}/reset-password` : returnTo);
}
