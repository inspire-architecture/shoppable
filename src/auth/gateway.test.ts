import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isEmailLinkType, supabaseGateway } from "./gateway";
import { fakeAuthClient, authError } from "./test-helpers";

const ORIGIN = "https://abcdefgh.supabase.co";

let errorLog: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  errorLog = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  errorLog.mockRestore();
});

describe("supabaseGateway.getUser", () => {
  it("is null when signed out or when the auth service reports an error", async () => {
    expect(await supabaseGateway(fakeAuthClient(), ORIGIN).getUser()).toBeNull();

    const failing = fakeAuthClient({
      getUser: async () => ({ data: { user: null }, error: authError("bad_jwt", 401) }),
    });
    expect(await supabaseGateway(failing, ORIGIN).getUser()).toBeNull();
  });

  it("reads the id, the email and whether it is confirmed from the auth service's answer", async () => {
    const client = fakeAuthClient({
      getUser: async () => ({
        data: {
          user: {
            id: "user-1",
            email: "sam@example.com",
            email_confirmed_at: "2026-11-30T10:00:00Z",
            user_metadata: { full_name: "  Sam Taylor ", email_verified: false },
          },
        },
        error: null,
      }),
    });

    expect(await supabaseGateway(client, ORIGIN).getUser()).toEqual({
      id: "user-1",
      email: "sam@example.com",
      emailConfirmed: true,
      name: "Sam Taylor",
    });
  });

  it("does not take the user's own metadata as proof that the email is confirmed", async () => {
    const client = fakeAuthClient({
      getUser: async () => ({
        data: {
          user: {
            id: "user-1",
            email: "sam@example.com",
            email_confirmed_at: null,
            user_metadata: { email_verified: true },
          },
        },
        error: null,
      }),
    });

    expect((await supabaseGateway(client, ORIGIN).getUser())?.emailConfirmed).toBe(false);
  });
});

describe("supabaseGateway.signInWithPassword", () => {
  it("gives one answer for a wrong password, an unknown address, an unconfirmed address and a banned user", async () => {
    for (const [code, status] of [
      ["invalid_credentials", 400],
      ["email_not_confirmed", 400],
      ["user_not_found", 404],
      ["user_banned", 403],
      ["validation_failed", 422],
    ] as const) {
      const client = fakeAuthClient({
        signInWithPassword: async () => ({ data: {}, error: authError(code, status) }),
      });
      expect(await supabaseGateway(client, ORIGIN).signInWithPassword("a@example.com", "pw"), code).toBe(
        "rejected",
      );
    }
  });

  it("tells a rate limit and an outage apart from a refusal", async () => {
    const limited = fakeAuthClient({
      signInWithPassword: async () => ({ data: {}, error: authError("over_request_rate_limit", 429) }),
    });
    expect(await supabaseGateway(limited, ORIGIN).signInWithPassword("a@example.com", "pw")).toBe(
      "rate-limited",
    );

    const down = fakeAuthClient({
      signInWithPassword: async () => ({ data: {}, error: authError("unexpected_failure", 500) }),
    });
    expect(await supabaseGateway(down, ORIGIN).signInWithPassword("a@example.com", "pw")).toBe(
      "unavailable",
    );

    const offline = fakeAuthClient({
      signInWithPassword: async () => ({
        data: {},
        error: { name: "AuthRetryableFetchError", status: 0, message: "fetch failed" },
      }),
    });
    expect(await supabaseGateway(offline, ORIGIN).signInWithPassword("a@example.com", "pw")).toBe(
      "unavailable",
    );
  });

  it("is ok when the auth service accepts the password", async () => {
    const client = fakeAuthClient({ signInWithPassword: async () => ({ data: { session: {} }, error: null }) });

    expect(await supabaseGateway(client, ORIGIN).signInWithPassword("a@example.com", "pw")).toBe("ok");
  });
});

describe("supabaseGateway.signUp", () => {
  const input = { email: "a@example.com", password: "long-enough-password", redirectTo: "https://roomlinq.com/auth/callback" };

  it("asks for the confirmation link to come back to the callback", async () => {
    const client = fakeAuthClient();
    await supabaseGateway(client, ORIGIN).signUp(input);

    expect(client.auth.signUp).toHaveBeenCalledWith({
      email: input.email,
      password: input.password,
      options: { emailRedirectTo: input.redirectTo },
    });
  });

  it("gives a new address and a taken address the same answer", async () => {
    const fresh = fakeAuthClient({ signUp: async () => ({ data: { user: {}, session: null }, error: null }) });
    const hidden = fakeAuthClient({
      // What the service returns for a taken address while confirmation is on.
      signUp: async () => ({ data: { user: { identities: [] }, session: null }, error: null }),
    });
    const taken = fakeAuthClient({
      signUp: async () => ({ data: { user: null, session: null }, error: authError("user_already_exists", 422) }),
    });
    const throttled = fakeAuthClient({
      signUp: async () => ({ data: { user: null, session: null }, error: authError("over_email_send_rate_limit", 429) }),
    });

    for (const client of [fresh, hidden, taken, throttled]) {
      expect(await supabaseGateway(client, ORIGIN).signUp(input)).toBe("accepted");
    }
  });

  it("logs an unexpected refusal by its code, without the address or the password", async () => {
    const client = fakeAuthClient({
      signUp: async () => ({
        data: { user: null, session: null },
        error: authError("signup_disabled", 422, "Signups not allowed for a@example.com"),
      }),
    });

    expect(await supabaseGateway(client, ORIGIN).signUp(input)).toBe("accepted");
    const logged = errorLog.mock.calls.flat().join(" ");
    expect(logged).toContain("signup_disabled");
    expect(logged).not.toContain("a@example.com");
    expect(logged).not.toContain(input.password);
  });

  it("reports a weak password and an outage, which say nothing about an account", async () => {
    const weak = fakeAuthClient({
      signUp: async () => ({ data: { user: null, session: null }, error: authError("weak_password", 422) }),
    });
    expect(await supabaseGateway(weak, ORIGIN).signUp(input)).toBe("weak-password");

    const down = fakeAuthClient({
      signUp: async () => ({ data: { user: null, session: null }, error: authError("unexpected_failure", 503) }),
    });
    expect(await supabaseGateway(down, ORIGIN).signUp(input)).toBe("unavailable");
  });

  it("reports a session when the project signs new users in without confirmation", async () => {
    const client = fakeAuthClient({ signUp: async () => ({ data: { user: {}, session: {} }, error: null }) });

    expect(await supabaseGateway(client, ORIGIN).signUp(input)).toBe("signed-in");
  });
});

describe("supabaseGateway.googleSignInUrl", () => {
  it("starts OAuth with Google without redirecting by itself, and returns the project's address", async () => {
    const url = `${ORIGIN}/auth/v1/authorize?provider=google`;
    const client = fakeAuthClient({ signInWithOAuth: async () => ({ data: { url, provider: "google" }, error: null }) });

    expect(await supabaseGateway(client, ORIGIN).googleSignInUrl("https://roomlinq.com/auth/callback")).toBe(url);
    expect(client.auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: "google",
      options: { redirectTo: "https://roomlinq.com/auth/callback", skipBrowserRedirect: true },
    });
  });

  it("is null for an address that is not the project's, and when the service fails", async () => {
    const elsewhere = fakeAuthClient({
      signInWithOAuth: async () => ({ data: { url: "https://evil.example/authorize", provider: "google" }, error: null }),
    });
    expect(await supabaseGateway(elsewhere, ORIGIN).googleSignInUrl("https://roomlinq.com/auth/callback")).toBeNull();

    const failing = fakeAuthClient({
      signInWithOAuth: async () => ({ data: { url: null, provider: "google" }, error: authError("provider_disabled", 400) }),
    });
    expect(await supabaseGateway(failing, ORIGIN).googleSignInUrl("https://roomlinq.com/auth/callback")).toBeNull();
  });
});

describe("supabaseGateway.exchangeCode and verifyEmailLink", () => {
  it("passes the flow id of the callback on, and says when the code was for a password reset", async () => {
    const client = fakeAuthClient({
      exchangeCodeForSession: async () => ({ data: { session: {}, user: {}, redirectType: "recovery" }, error: null }),
    });

    expect(await supabaseGateway(client, ORIGIN).exchangeCode("code-1", "flow-1")).toEqual({ ok: true, recovery: true });
    expect(client.auth.exchangeCodeForSession).toHaveBeenCalledWith("code-1", { flowId: "flow-1" });
  });

  it("is an ordinary sign-in otherwise, and a failure when the code is refused", async () => {
    const fine = fakeAuthClient({
      exchangeCodeForSession: async () => ({ data: { session: {}, user: {}, redirectType: null }, error: null }),
    });
    expect(await supabaseGateway(fine, ORIGIN).exchangeCode("code-1", null)).toEqual({ ok: true, recovery: false });
    expect(fine.auth.exchangeCodeForSession).toHaveBeenCalledWith("code-1", undefined);

    const refused = fakeAuthClient({
      exchangeCodeForSession: async () => ({ data: { session: null, user: null }, error: authError("bad_code_verifier", 400) }),
    });
    expect(await supabaseGateway(refused, ORIGIN).exchangeCode("code-1", null)).toEqual({ ok: false });
  });

  it("verifies a token hash from an email, treating a recovery link as a password reset", async () => {
    const client = fakeAuthClient({ verifyOtp: async () => ({ data: { session: {}, user: {} }, error: null }) });

    expect(await supabaseGateway(client, ORIGIN).verifyEmailLink("hash", "recovery")).toEqual({ ok: true, recovery: true });
    expect(await supabaseGateway(client, ORIGIN).verifyEmailLink("hash", "email")).toEqual({ ok: true, recovery: false });
    expect(client.auth.verifyOtp).toHaveBeenCalledWith({ token_hash: "hash", type: "recovery" });

    const expired = fakeAuthClient({ verifyOtp: async () => ({ data: { session: null, user: null }, error: authError("otp_expired", 403) }) });
    expect(await supabaseGateway(expired, ORIGIN).verifyEmailLink("hash", "email")).toEqual({ ok: false });
  });

  it("knows which link types an email may carry", () => {
    expect(isEmailLinkType("recovery")).toBe(true);
    expect(isEmailLinkType("signup")).toBe(true);
    expect(isEmailLinkType("sms")).toBe(false);
    expect(isEmailLinkType(null)).toBe(false);
  });
});

describe("supabaseGateway.requestPasswordReset", () => {
  it("gives a known address, an unknown address and a throttled address the same answer", async () => {
    const known = fakeAuthClient();
    const unknown = fakeAuthClient({ resetPasswordForEmail: async () => ({ data: null, error: authError("user_not_found", 404) }) });
    const throttled = fakeAuthClient({
      resetPasswordForEmail: async () => ({ data: null, error: authError("over_email_send_rate_limit", 429) }),
    });

    for (const client of [known, unknown, throttled]) {
      expect(await supabaseGateway(client, ORIGIN).requestPasswordReset("a@example.com", "https://roomlinq.com/auth/callback")).toBe("accepted");
    }
    expect(known.auth.resetPasswordForEmail).toHaveBeenCalledWith("a@example.com", {
      redirectTo: "https://roomlinq.com/auth/callback",
    });
  });

  it("reports an outage", async () => {
    const down = fakeAuthClient({ resetPasswordForEmail: async () => ({ data: null, error: authError("unexpected_failure", 500) }) });

    expect(await supabaseGateway(down, ORIGIN).requestPasswordReset("a@example.com", "https://roomlinq.com/auth/callback")).toBe("unavailable");
  });
});

describe("supabaseGateway.updatePassword and signOut", () => {
  it("maps the service's answers about a new password", async () => {
    const cases = [
      [null, "ok"],
      [authError("weak_password", 422), "weak-password"],
      [authError("same_password", 422), "same-password"],
      [authError("session_not_found", 403), "session-missing"],
      [authError("reauthentication_needed", 400), "session-missing"],
      [authError("unexpected_failure", 500), "unavailable"],
    ] as const;

    for (const [error, expected] of cases) {
      const client = fakeAuthClient({ updateUser: async () => ({ data: { user: error ? null : {} }, error }) });
      expect(await supabaseGateway(client, ORIGIN).updatePassword("a-new-long-password"), expected).toBe(expected);
    }
  });

  it("signs out this browser only", async () => {
    const client = fakeAuthClient();
    await supabaseGateway(client, ORIGIN).signOut();

    expect(client.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
  });
});
