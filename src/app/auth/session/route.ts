import "server-only";
import { type AccountSummary, accountInitial } from "@/auth/display";
import { getSession } from "@/auth/session";

export const dynamic = "force-dynamic";

/**
 * What the header's account menu shows: whether the visitor is signed in and,
 * if so, a name and an initial. The public pages are prerendered and the
 * session cookie cannot be read by script, so the header asks here.
 */
export async function GET(): Promise<Response> {
  const session = await getSession();
  const body: AccountSummary =
    session === null
      ? { signedIn: false }
      : { signedIn: true, name: session.name, initial: accountInitial(session.name, session.email) };

  return Response.json(body, { headers: { "Cache-Control": "private, no-store" } });
}
