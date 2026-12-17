import type { SupabaseClient } from "@supabase/supabase-js";

// Everything the site asks of the auth service, as one small interface. The
// pages, actions and routes use only this; `supabaseGateway` is the one place
// that talks to Supabase Auth, and tests and the development fake provide
// their own. This file has no server-only import so that tests can build a
// gateway around a fake client.

export type AuthUser = {
  id: string;
  email: string;
  /** Whether the auth service has confirmed that the user owns the address. */
  emailConfirmed: boolean;
  /** The name the sign-in provider gave, if any. Shown, never trusted. */
  name: string | null;
};

/**
 * "rejected" covers a wrong password, an unknown address and an unconfirmed
 * address alike: the caller must not be able to tell them apart.
 */
export type SignInResult = "ok" | "rejected" | "rate-limited" | "unavailable";

/**
 * "accepted" is what a new address and an address that already has an account
 * both get. "signed-in" only happens when the project does not ask for email
 * confirmation.
 */
export type SignUpResult = "accepted" | "signed-in" | "weak-password" | "unavailable";

export type ResetRequestResult = "accepted" | "unavailable";

export type PasswordUpdateResult =
  | "ok"
  | "weak-password"
  | "same-password"
  | "session-missing"
  | "unavailable";

export type CallbackResult = { ok: true; recovery: boolean } | { ok: false };

export const EMAIL_LINK_TYPES = ["signup", "email", "recovery", "invite", "magiclink", "email_change"] as const;
export type EmailLinkType = (typeof EMAIL_LINK_TYPES)[number];

export function isEmailLinkType(value: string | null): value is EmailLinkType {
  return (EMAIL_LINK_TYPES as readonly string[]).includes(value ?? "");
}

export interface AuthGateway {
  /** The signed-in user, checked with the auth service; null when signed out. */
  getUser(): Promise<AuthUser | null>;
  signInWithPassword(email: string, password: string): Promise<SignInResult>;
  signUp(input: { email: string; password: string; redirectTo: string }): Promise<SignUpResult>;
  /** The address at the auth service that starts sign-in with Google, or null. */
  googleSignInUrl(redirectTo: string): Promise<string | null>;
  /** Finishes a sign-in that came back with a one-time code. */
  exchangeCode(code: string, flowId: string | null): Promise<CallbackResult>;
  /** Finishes a link from an email that carries a token hash. */
  verifyEmailLink(tokenHash: string, type: EmailLinkType): Promise<CallbackResult>;
  requestPasswordReset(email: string, redirectTo: string): Promise<ResetRequestResult>;
  updatePassword(password: string): Promise<PasswordUpdateResult>;
  signOut(): Promise<void>;
}

type AuthFailure = { name?: string; status?: number; code?: string } | null;

/** A failure of the service or the network, not an answer about an account. */
function isOutage(error: NonNullable<AuthFailure>): boolean {
  const status = typeof error.status === "number" ? error.status : 0;
  return status === 0 || status >= 500 || error.name === "AuthRetryableFetchError";
}

function isRateLimit(error: NonNullable<AuthFailure>): boolean {
  return error.status === 429 || error.code === "over_request_rate_limit";
}

/**
 * What to write to the server log about a refusal by the auth service: its
 * error code and status. Never the message, which can quote an email address.
 */
function describe(error: NonNullable<AuthFailure>): string {
  return `${error.code ?? error.name ?? "unknown"} (status ${error.status ?? "none"})`;
}

type AuthClient = Pick<SupabaseClient, "auth">;

/** The gateway of a Supabase project. `authOrigin` is the project URL's origin. */
export function supabaseGateway(client: AuthClient, authOrigin: string): AuthGateway {
  const { auth } = client;

  return {
    async getUser() {
      const { data, error } = await auth.getUser();
      const user = data?.user ?? null;
      if (error || user === null || !user.email) {
        return null;
      }
      const meta = user.user_metadata ?? {};
      const name = [meta.full_name, meta.name].find(
        (candidate): candidate is string => typeof candidate === "string" && candidate.trim() !== "",
      );
      return {
        id: user.id,
        email: user.email,
        emailConfirmed: Boolean(user.email_confirmed_at),
        name: name?.trim().slice(0, 80) ?? null,
      };
    },

    async signInWithPassword(email, password) {
      const { error } = await auth.signInWithPassword({ email, password });
      if (!error) {
        return "ok";
      }
      if (isRateLimit(error)) {
        return "rate-limited";
      }
      return isOutage(error) ? "unavailable" : "rejected";
    },

    async signUp({ email, password, redirectTo }) {
      const { data, error } = await auth.signUp({
        email,
        password,
        options: { emailRedirectTo: redirectTo },
      });
      if (!error) {
        return data?.session ? "signed-in" : "accepted";
      }
      if (error.code === "weak_password" || error.name === "AuthWeakPasswordError") {
        return "weak-password";
      }
      if (isOutage(error)) {
        return "unavailable";
      }
      // An address that is taken, a rate limit on emails to it, a refused
      // address: the visitor gets the same answer as for a new address. The
      // owner can see in the log that something other than "taken" happened.
      if (error.code !== "user_already_exists" && error.code !== "email_exists") {
        console.error(`Sign-up was not accepted by the auth service: ${describe(error)}`);
      }
      return "accepted";
    },

    async googleSignInUrl(redirectTo) {
      const { data, error } = await auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo, skipBrowserRedirect: true },
      });
      const url = data?.url ?? null;
      if (error || url === null) {
        if (error) {
          console.error(`Sign-in with Google could not be started: ${describe(error)}`);
        }
        return null;
      }
      // Only ever send the visitor to the project's own auth endpoint.
      return URL.canParse(url) && new URL(url).origin === authOrigin ? url : null;
    },

    async exchangeCode(code, flowId) {
      const { data, error } = await auth.exchangeCodeForSession(
        code,
        flowId === null ? undefined : { flowId },
      );
      if (error || !data?.session) {
        return { ok: false };
      }
      const redirectType = (data as { redirectType?: string | null }).redirectType ?? null;
      return { ok: true, recovery: redirectType === "recovery" };
    },

    async verifyEmailLink(tokenHash, type) {
      const { data, error } = await auth.verifyOtp({ token_hash: tokenHash, type });
      if (error || !data?.session) {
        return { ok: false };
      }
      return { ok: true, recovery: type === "recovery" };
    },

    async requestPasswordReset(email, redirectTo) {
      const { error } = await auth.resetPasswordForEmail(email, { redirectTo });
      if (error && isOutage(error)) {
        return "unavailable";
      }
      if (error && error.code !== "user_not_found") {
        console.error(`A password reset was not accepted by the auth service: ${describe(error)}`);
      }
      return "accepted";
    },

    async updatePassword(password) {
      const { error } = await auth.updateUser({ password });
      if (!error) {
        return "ok";
      }
      if (error.code === "weak_password" || error.name === "AuthWeakPasswordError") {
        return "weak-password";
      }
      if (error.code === "same_password") {
        return "same-password";
      }
      if (isOutage(error)) {
        return "unavailable";
      }
      return "session-missing";
    },

    async signOut() {
      // "local" ends this browser's session only; other devices stay signed in.
      await auth.signOut({ scope: "local" });
    },
  };
}
