import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getDictionary } from "@/i18n/get-dictionary";
import {
  forgotPasswordAction,
  googleSignInAction,
  resetPasswordAction,
  signInAction,
  signUpAction,
} from "./actions";
import { RETURN_COOKIE } from "./cookies";
import { idleState } from "./form-state";
import { supabaseGateway } from "./gateway";
import { getAuthGateway } from "./server";
import { authError, fakeAuthClient, fakeCookieStore, fakeGateway, form, SAM } from "./test-helpers";

vi.mock("next/navigation", () => ({
  redirect: vi.fn((to: string) => {
    throw new Error(`NEXT_REDIRECT ${to}`);
  }),
}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("./server", () => ({ getAuthGateway: vi.fn() }));

const { auth: t } = getDictionary("en");
const ORIGIN = "https://abcdefgh.supabase.co";
const PASSWORD = "a-long-enough-password";

let store: ReturnType<typeof fakeCookieStore>;

beforeEach(() => {
  store = fakeCookieStore();
  vi.mocked(cookies).mockReset().mockResolvedValue(store as never);
  vi.mocked(redirect).mockClear();
  vi.mocked(getAuthGateway).mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

function withGateway(overrides: Parameters<typeof fakeGateway>[0] = {}) {
  const gateway = fakeGateway(overrides);
  vi.mocked(getAuthGateway).mockResolvedValue(gateway);
  return gateway;
}

describe("while sign-in is not configured", () => {
  beforeEach(() => {
    vi.mocked(getAuthGateway).mockResolvedValue(null);
  });

  it("every form says so and sends nothing", async () => {
    const fields = { locale: "en", email: "sam@example.com", password: PASSWORD, repeat: PASSWORD };

    for (const action of [signInAction, signUpAction, forgotPasswordAction, resetPasswordAction]) {
      const state = await action(idleState, form(fields));
      expect(state.status).toBe("error");
      expect(state.message).toBe(t.errors.notConfigured);
    }
    expect(redirect).not.toHaveBeenCalled();
  });

  it("the Google button returns to the sign-in page", async () => {
    await expect(googleSignInAction(form({ locale: "en" }))).rejects.toThrow(
      "NEXT_REDIRECT /en/sign-in?notice=google",
    );
  });
});

describe("signInAction", () => {
  it("signs in and returns to the page the visitor came from", async () => {
    const gateway = withGateway();

    await expect(
      signInAction(
        idleState,
        form({ locale: "en", email: " Sam@Example.com ", password: PASSWORD, returnTo: "/en/tools/ai-interior-design" }),
      ),
    ).rejects.toThrow("NEXT_REDIRECT /en/tools/ai-interior-design");
    expect(gateway.signInWithPassword).toHaveBeenCalledWith("sam@example.com", PASSWORD);
  });

  it("goes to the account page when the return path is missing or not on this site", async () => {
    withGateway();

    for (const returnTo of ["", "https://evil.example/en/account", "//evil.example", "/\\evil.example", "/admin"]) {
      await expect(
        signInAction(idleState, form({ locale: "en", email: "sam@example.com", password: PASSWORD, returnTo })),
      ).rejects.toThrow("NEXT_REDIRECT /en/account");
    }
  });

  it("goes to the German account page from the German form when there is no return path", async () => {
    withGateway();

    await expect(
      signInAction(idleState, form({ locale: "de", email: "sam@example.com", password: PASSWORD, returnTo: "" })),
    ).rejects.toThrow("NEXT_REDIRECT /de/account");
  });

  it("validates the fields before asking the auth service", async () => {
    const gateway = withGateway();

    const empty = await signInAction(idleState, form({ locale: "en", email: "", password: "" }));
    expect(empty.fields).toEqual({ email: t.errors.emailRequired, password: t.errors.passwordRequired });

    const malformed = await signInAction(idleState, form({ locale: "en", email: "sam@", password: "x" }));
    expect(malformed.fields).toEqual({ email: t.errors.emailInvalid });
    expect(malformed.values).toEqual({ email: "sam@" });

    expect(gateway.signInWithPassword).not.toHaveBeenCalled();
  });

  it("gives the same message for a wrong password, an unknown address and an unconfirmed address", async () => {
    const states = [];
    for (const [code, status] of [
      ["invalid_credentials", 400],
      ["user_not_found", 404],
      ["email_not_confirmed", 400],
    ] as const) {
      const client = fakeAuthClient({
        signInWithPassword: async () => ({ data: {}, error: authError(code, status, `${code} for sam@example.com`) }),
      });
      vi.mocked(getAuthGateway).mockResolvedValue(supabaseGateway(client, ORIGIN));
      states.push(
        await signInAction(idleState, form({ locale: "en", email: "sam@example.com", password: PASSWORD })),
      );
    }

    expect(states[0]).toEqual({
      status: "error",
      message: t.signIn.rejected,
      fields: {},
      values: { email: "sam@example.com" },
    });
    expect(states[1]).toEqual(states[0]);
    expect(states[2]).toEqual(states[0]);
    expect(redirect).not.toHaveBeenCalled();
  });

  it("never puts the password back into the form", async () => {
    withGateway({ signInWithPassword: async () => "rejected" });

    const state = await signInAction(idleState, form({ locale: "en", email: "sam@example.com", password: PASSWORD }));

    expect(JSON.stringify(state)).not.toContain(PASSWORD);
  });

  it("says when there were too many attempts and when the service is down", async () => {
    withGateway({ signInWithPassword: async () => "rate-limited" });
    expect(
      (await signInAction(idleState, form({ locale: "en", email: "sam@example.com", password: PASSWORD }))).message,
    ).toBe(t.signIn.rateLimited);

    withGateway({ signInWithPassword: async () => "unavailable" });
    expect(
      (await signInAction(idleState, form({ locale: "en", email: "sam@example.com", password: PASSWORD }))).message,
    ).toBe(t.errors.unavailable);
  });
});

describe("signUpAction", () => {
  const fields = { locale: "en", email: "sam@example.com", password: PASSWORD, returnTo: "/en/tools" };

  it("asks for at least 10 characters before asking the auth service", async () => {
    const gateway = withGateway();

    const state = await signUpAction(idleState, form({ ...fields, password: "short-pw9" }));

    expect(state.status).toBe("error");
    expect(state.fields).toEqual({ password: t.errors.passwordShort });
    expect(state.values).toEqual({ email: "sam@example.com" });
    expect(gateway.signUp).not.toHaveBeenCalled();
  });

  it("refuses a password longer than the auth service keeps", async () => {
    withGateway();

    const state = await signUpAction(idleState, form({ ...fields, password: "x".repeat(73) }));

    expect(state.fields).toEqual({ password: t.errors.passwordLong });
  });

  it("sends the confirmation link back to the callback of the site", async () => {
    const gateway = withGateway();

    await signUpAction(idleState, form(fields));

    expect(gateway.signUp).toHaveBeenCalledWith({
      email: "sam@example.com",
      password: PASSWORD,
      redirectTo: "http://localhost:3000/auth/callback",
    });
  });

  it("gives a new address and an address that already has an account the same answer", async () => {
    const answers = [];
    for (const signUp of [
      async () => ({ data: { user: { id: "new" }, session: null }, error: null }),
      async () => ({ data: { user: { id: "hidden", identities: [] }, session: null }, error: null }),
      async () => ({ data: { user: null, session: null }, error: authError("user_already_exists", 422) }),
    ]) {
      vi.mocked(getAuthGateway).mockResolvedValue(supabaseGateway(fakeAuthClient({ signUp }), ORIGIN));
      answers.push(await signUpAction(idleState, form(fields)));
    }

    expect(answers[0]).toEqual({ status: "done", message: null, fields: {}, values: {} });
    expect(answers[1]).toEqual(answers[0]);
    expect(answers[2]).toEqual(answers[0]);
  });

  it("remembers where to return to for the confirmation link, as a safe path only", async () => {
    withGateway();
    await signUpAction(idleState, form(fields));
    expect(store.jar.get(RETURN_COOKIE)).toBe("/en/tools");

    await signUpAction(idleState, form({ ...fields, returnTo: "https://evil.example" }));
    expect(store.jar.get(RETURN_COOKIE)).toBe("/en/account");
  });

  it("goes straight on when the project signs new users in without confirmation", async () => {
    withGateway({ signUp: async () => "signed-in" });

    await expect(signUpAction(idleState, form(fields))).rejects.toThrow("NEXT_REDIRECT /en/tools");
  });

  it("reports a weak password on the password field", async () => {
    withGateway({ signUp: async () => "weak-password" });

    const state = await signUpAction(idleState, form(fields));

    expect(state.fields).toEqual({ password: t.errors.weakPassword });
  });
});

describe("forgotPasswordAction", () => {
  it("gives a known and an unknown address the same answer", async () => {
    const answers = [];
    for (const resetPasswordForEmail of [
      async () => ({ data: {}, error: null }),
      async () => ({ data: null, error: authError("user_not_found", 404) }),
    ]) {
      vi.mocked(getAuthGateway).mockResolvedValue(
        supabaseGateway(fakeAuthClient({ resetPasswordForEmail }), ORIGIN),
      );
      answers.push(await forgotPasswordAction(idleState, form({ locale: "en", email: "sam@example.com" })));
    }

    expect(answers[0]).toEqual({ status: "done", message: null, fields: {}, values: {} });
    expect(answers[1]).toEqual(answers[0]);
  });

  it("sends the link back to the callback of the site", async () => {
    const gateway = withGateway();

    await forgotPasswordAction(idleState, form({ locale: "en", email: "sam@example.com" }));

    expect(gateway.requestPasswordReset).toHaveBeenCalledWith(
      "sam@example.com",
      "http://localhost:3000/auth/callback",
    );
  });

  it("asks for an email address first", async () => {
    const gateway = withGateway();

    const state = await forgotPasswordAction(idleState, form({ locale: "en", email: "not-an-address" }));

    expect(state.fields).toEqual({ email: t.errors.emailInvalid });
    expect(gateway.requestPasswordReset).not.toHaveBeenCalled();
  });
});

describe("resetPasswordAction", () => {
  const fields = { locale: "en", password: PASSWORD, repeat: PASSWORD };

  it("needs the session that the link from the email opened", async () => {
    const gateway = withGateway({ getUser: async () => null });

    const state = await resetPasswordAction(idleState, form(fields));

    expect(state).toMatchObject({ status: "error", message: t.reset.expiredBody });
    expect(gateway.updatePassword).not.toHaveBeenCalled();
  });

  it("checks the length and that both entries are the same", async () => {
    const gateway = withGateway({ getUser: async () => SAM });

    expect((await resetPasswordAction(idleState, form({ ...fields, password: "short", repeat: "short" }))).fields).toEqual({
      password: t.errors.passwordShort,
    });
    expect((await resetPasswordAction(idleState, form({ ...fields, repeat: `${PASSWORD}x` }))).fields).toEqual({
      repeat: t.errors.passwordMismatch,
    });
    expect(gateway.updatePassword).not.toHaveBeenCalled();
  });

  it("saves the new password for the signed-in user", async () => {
    const gateway = withGateway({ getUser: async () => SAM });

    const state = await resetPasswordAction(idleState, form(fields));

    expect(state.status).toBe("done");
    expect(gateway.updatePassword).toHaveBeenCalledWith(PASSWORD);
  });

  it("explains a password the service refuses", async () => {
    withGateway({ getUser: async () => SAM, updatePassword: async () => "same-password" });
    expect((await resetPasswordAction(idleState, form(fields))).fields).toEqual({ password: t.reset.samePassword });

    withGateway({ getUser: async () => SAM, updatePassword: async () => "weak-password" });
    expect((await resetPasswordAction(idleState, form(fields))).fields).toEqual({ password: t.errors.weakPassword });

    withGateway({ getUser: async () => SAM, updatePassword: async () => "session-missing" });
    expect((await resetPasswordAction(idleState, form(fields))).message).toBe(t.reset.expiredBody);
  });
});

describe("googleSignInAction", () => {
  it("starts OAuth with the callback built from the site URL and goes to the auth service", async () => {
    const gateway = withGateway();

    await expect(googleSignInAction(form({ locale: "en", returnTo: "/en/tools" }))).rejects.toThrow(
      "NEXT_REDIRECT https://abcdefgh.supabase.co/auth/v1/authorize?provider=google",
    );
    expect(gateway.googleSignInUrl).toHaveBeenCalledWith("http://localhost:3000/auth/callback");
  });

  it("keeps the page to return to in a short-lived httpOnly cookie, never in the callback address", async () => {
    withGateway();

    await expect(googleSignInAction(form({ locale: "en", returnTo: "/en/account/designs" }))).rejects.toThrow();

    expect(store.writes).toEqual([
      {
        name: RETURN_COOKIE,
        value: "/en/account/designs",
        options: { path: "/auth", httpOnly: true, sameSite: "lax", secure: false, maxAge: 600 },
      },
    ]);
  });

  it("stores only a path on this site", async () => {
    withGateway();

    await expect(googleSignInAction(form({ locale: "en", returnTo: "https://evil.example/x" }))).rejects.toThrow();

    expect(store.jar.get(RETURN_COOKIE)).toBe("/en/account");
  });

  it("returns to the sign-in page with a notice when OAuth cannot be started", async () => {
    withGateway({ googleSignInUrl: async () => null });

    await expect(googleSignInAction(form({ locale: "en", returnTo: "/en/tools" }))).rejects.toThrow(
      "NEXT_REDIRECT /en/sign-in?notice=google&returnTo=%2Fen%2Ftools",
    );
  });
});
