import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { authCookieOptions } from "./cookies";
import { devFakeGateway } from "./dev-fake";
import { type AuthEnv, devFakeMode, readAuthEnv } from "./env";
import { type AuthGateway, supabaseGateway } from "./gateway";

/**
 * A Supabase client for one request, acting as the visitor: it carries the
 * anon key and the session from the request's cookies, so row-level security
 * applies to everything it does. Make a new one for every request.
 *
 * In a server action or a route handler it also writes refreshed session
 * cookies. A page cannot set cookies; there the write is skipped, and
 * src/proxy.ts has already refreshed the session before the page rendered.
 */
export async function createServerSupabase(env: AuthEnv): Promise<SupabaseClient> {
  const store = await cookies();
  return createServerClient(env.url, env.anonKey, {
    cookieOptions: authCookieOptions(),
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) {
            store.set(name, value, options);
          }
        } catch {
          // Rendering a page: cookies are read-only here.
        }
      },
    },
  });
}

/**
 * A Supabase client with the service-role key, which bypasses row-level
 * security. It never leaves the server and holds no session. Only the code
 * that must act outside a user's own rows may use it: copying and removing
 * pictures in the private bucket, deleting an account, writing and counting
 * event rows (usage, page views, link clicks), and reading for the admin
 * panel after the admin check. Every caller passes a user id taken from the
 * server session, never one sent by the browser.
 */
export function createServiceSupabase(env: AuthEnv): SupabaseClient | null {
  if (env.serviceRoleKey === null) {
    return null;
  }
  return createClient(env.url, env.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/**
 * The auth service for this request, or null while sign-in is not configured.
 */
export async function getAuthGateway(): Promise<AuthGateway | null> {
  const fake = devFakeMode();
  if (fake !== null) {
    return devFakeGateway(fake);
  }
  const env = readAuthEnv();
  if (env === null) {
    return null;
  }
  return supabaseGateway(await createServerSupabase(env), env.url);
}
