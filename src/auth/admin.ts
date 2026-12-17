import "server-only";
import { notFound } from "next/navigation";
import { DEV_USER } from "./dev-fake";
import { devFakeMode, readAuthEnv } from "./env";
import { getSession, type Session } from "./session";

/** The addresses that are administrators, in lower case. */
function adminEmails(): string[] {
  // Development only: in the "admin" modes of the fake data source its
  // made-up person is the administrator, so the panel can be looked at.
  // devFakeMode() is null in a production build, whatever the flag says.
  const fake = devFakeMode();
  if (fake === "admin" || fake === "admin-billing") {
    return [DEV_USER.email.toLowerCase()];
  }
  return readAuthEnv()?.adminEmails ?? [];
}

/**
 * Whether the session belongs to an administrator: its confirmed email is one
 * of ADMIN_EMAILS, compared without regard to case. Nothing in the database
 * can make someone an admin, and an unconfirmed address never counts.
 */
export function isAdmin(session: Session | null): boolean {
  if (session === null || !session.emailConfirmed) {
    return false;
  }
  const email = session.email.trim().toLowerCase();
  return email !== "" && adminEmails().includes(email);
}

/**
 * The session of an administrator. Anyone else, signed in or not, gets the
 * 404 page, so that an admin address does not show that it exists.
 */
export async function requireAdmin(): Promise<Session> {
  const session = await getSession();
  if (session === null || !isAdmin(session)) {
    notFound();
  }
  return session;
}
