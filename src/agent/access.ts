import "server-only";
import { isSameOrigin } from "@/auth/same-origin";
import { getSession, type Session } from "@/auth/session";

function refuse(status: number, error: string, reason: string): Response {
  return Response.json({ error, reason }, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Guards an endpoint of the tools: the request must come from a page of this
 * site, from a signed-in user whose email address is confirmed. Returns the
 * session, or the response to send instead (403 for another site's request,
 * 401 otherwise). Call it before any other work.
 *
 * The session is the one the auth service confirms from the cookie; nothing
 * the request says about who sent it is used.
 */
export async function checkAccess(request: Request): Promise<{ session: Session } | { denied: Response }> {
  if (!isSameOrigin(request)) {
    return { denied: refuse(403, "This request did not come from the site.", "cross-site") };
  }
  const session = await getSession();
  if (session === null) {
    return { denied: refuse(401, "Sign in to use the tools.", "signed-out") };
  }
  if (!session.emailConfirmed) {
    return {
      denied: refuse(401, "Confirm your email address to use the tools.", "unconfirmed"),
    };
  }
  return { session };
}
