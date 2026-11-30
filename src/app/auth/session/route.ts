import "server-only";
import { isAdmin } from "@/auth/admin";
import { type AccountSummary, accountInitial } from "@/auth/display";
import { getSession } from "@/auth/session";
import { getProfile } from "@/designs/store";

export const dynamic = "force-dynamic";

/**
 * What the header's account menu shows: whether the visitor is signed in and,
 * if so, a name and an initial, and for an administrator that they are one. The public pages are prerendered and the
 * session cookie cannot be read by script, so the header asks here.
 */
export async function GET(): Promise<Response> {
  const session = await getSession();
  let body: AccountSummary = { signedIn: false };
  if (session !== null) {
    // The name the user set in their settings comes before the provider's.
    const name =
      (await getProfile(session.userId).then(
        (profile) => profile.displayName,
        () => null,
      )) ?? session.name;
    body = {
      signedIn: true,
      name,
      initial: accountInitial(name, session.email),
      // Nothing at all is said about the admin panel to anyone else.
      ...(isAdmin(session) ? { admin: true as const } : {}),
    };
  }

  return Response.json(body, { headers: { "Cache-Control": "private, no-store" } });
}
