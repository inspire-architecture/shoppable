import "server-only";
import type { DevFakeMode } from "./env";
import type { AuthGateway, AuthUser } from "./gateway";

// The auth half of the development-only fake data source. It is reached only
// through devFakeMode() in ./env, which refuses it in a production build.

/** The made-up person the signed-in screens are shown for. */
export const DEV_USER: AuthUser = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "alex.morgan@example.com",
  emailConfirmed: true,
  name: "Alex Morgan",
};

/**
 * An auth service that knows one person. In the "signed-out" mode nobody is
 * signed in and every password is wrong, so the forms can be seen with their
 * messages; in the other modes the made-up person is always signed in.
 */
export function devFakeGateway(mode: DevFakeMode): AuthGateway {
  return {
    getUser: async () => (mode === "signed-out" ? null : DEV_USER),
    signInWithPassword: async () => "rejected",
    signUp: async () => "accepted",
    googleSignInUrl: async () => null,
    exchangeCode: async () => ({ ok: false }),
    verifyEmailLink: async () => ({ ok: false }),
    requestPasswordReset: async () => "accepted",
    updatePassword: async () => "ok",
    signOut: async () => {},
  };
}
