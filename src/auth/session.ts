import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { signInPath } from "./return-path";
import { getAuthGateway } from "./server";

export type Session = {
  /** The user's id, as the auth service states it. The only id ever used to read or write data. */
  userId: string;
  email: string;
  emailConfirmed: boolean;
  /** The name the sign-in provider gave, for display. */
  name: string | null;
};

/**
 * The signed-in user of this request, or null. The answer comes from the auth
 * service, which checks the session cookie; nothing the browser says about who
 * it is gets used. Null too while sign-in is not configured or the auth
 * service cannot be reached.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const gateway = await getAuthGateway();
  if (gateway === null) {
    return null;
  }
  try {
    const user = await gateway.getUser();
    return user === null
      ? null
      : { userId: user.id, email: user.email, emailConfirmed: user.emailConfirmed, name: user.name };
  } catch {
    return null;
  }
});

/**
 * The session of a signed-in user. A signed-out visitor is redirected to the
 * sign-in page, which sends them back to `returnTo` afterwards; only a path on
 * this site is carried.
 */
export async function requireUser(returnTo: string): Promise<Session> {
  const session = await getSession();
  if (session === null) {
    redirect(signInPath(returnTo));
  }
  return session;
}
