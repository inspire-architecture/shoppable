import "server-only";
import { notFound } from "next/navigation";
import { readAuthEnv } from "./env";
import { getSession, type Session } from "./session";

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
  const admins = readAuthEnv()?.adminEmails ?? [];
  return email !== "" && admins.includes(email);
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
