import { vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AuthGateway, AuthUser } from "./gateway";

// Helpers shared by the auth tests. Nothing here talks to a real service.

/** An error shaped like the ones the Supabase auth client returns. */
export function authError(code: string, status: number, message = "refused") {
  return { name: "AuthApiError", code, status, message };
}

type AuthMethod = (...args: never[]) => Promise<unknown>;

const AUTH_DEFAULTS: Record<string, AuthMethod> = {
  getUser: async () => ({ data: { user: null }, error: null }),
  signInWithPassword: async () => ({ data: { session: {} }, error: null }),
  signUp: async () => ({ data: { user: {}, session: null }, error: null }),
  signInWithOAuth: async () => ({ data: { url: null, provider: "google" }, error: null }),
  exchangeCodeForSession: async () => ({ data: { session: {}, user: {}, redirectType: null }, error: null }),
  verifyOtp: async () => ({ data: { session: {}, user: {} }, error: null }),
  resetPasswordForEmail: async () => ({ data: {}, error: null }),
  updateUser: async () => ({ data: { user: {} }, error: null }),
  signOut: async () => ({ error: null }),
};

type FakeAuth = Record<keyof typeof AUTH_DEFAULTS, ReturnType<typeof vi.fn>>;

/** A stand-in for the Supabase client with only `auth`, every method a spy. */
export function fakeAuthClient(overrides: Record<string, AuthMethod> = {}) {
  const auth = Object.fromEntries(
    Object.entries({ ...AUTH_DEFAULTS, ...overrides }).map(([name, method]) => [name, vi.fn(method)]),
  ) as FakeAuth;
  return { auth } as unknown as Pick<SupabaseClient, "auth"> & { auth: FakeAuth };
}

export const SAM: AuthUser = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "sam@example.com",
  emailConfirmed: true,
  name: "Sam Taylor",
};

/** A gateway whose every method is a spy with a harmless default. */
export function fakeGateway(overrides: Partial<AuthGateway> = {}) {
  const base: AuthGateway = {
    getUser: async () => null,
    signInWithPassword: async () => "ok",
    signUp: async () => "accepted",
    googleSignInUrl: async () => "https://abcdefgh.supabase.co/auth/v1/authorize?provider=google",
    exchangeCode: async () => ({ ok: true, recovery: false }),
    verifyEmailLink: async () => ({ ok: true, recovery: false }),
    requestPasswordReset: async () => "accepted",
    updatePassword: async () => "ok",
    signOut: async () => {},
  };
  const merged = { ...base, ...overrides };
  return Object.fromEntries(
    Object.entries(merged).map(([name, method]) => [name, vi.fn(method as (...args: unknown[]) => unknown)]),
  ) as unknown as { [K in keyof AuthGateway]: ReturnType<typeof vi.fn<AuthGateway[K]>> };
}

/** A stand-in for the cookie store of next/headers. */
export function fakeCookieStore(initial: Record<string, string> = {}) {
  const jar = new Map(Object.entries(initial));
  const writes: { name: string; value: string; options?: Record<string, unknown> }[] = [];
  return {
    jar,
    writes,
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string, options?: Record<string, unknown>) => {
      jar.set(name, value);
      writes.push({ name, value, options });
    },
    delete: (name: string) => {
      jar.delete(name);
      writes.push({ name, value: "", options: { maxAge: 0 } });
    },
  };
}

export function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    data.set(name, value);
  }
  return data;
}
