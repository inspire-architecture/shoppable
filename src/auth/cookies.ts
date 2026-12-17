import { siteConfig } from "@/config/site";

// The cookies of the accounts feature. All of them are strictly necessary for
// signing in; none is read by script in the browser.

/**
 * Options for the session cookies the Supabase client writes. The library's
 * own default leaves them readable by script, because its browser client reads
 * them; this site signs in and out on the server only, so they are httpOnly.
 */
export function authCookieOptions(siteUrl: string = siteConfig.url) {
  return {
    path: "/",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: siteUrl.startsWith("https://"),
  };
}

/** Whether the request carries a Supabase session cookie (possibly in chunks). */
export function hasAuthCookie(cookies: readonly { name: string }[]): boolean {
  return cookies.some(({ name }) => /^sb-[a-z0-9-]+-auth-token(?:\.\d+)?$/i.test(name));
}

/**
 * Remembers where to go after signing in with Google, for the few minutes the
 * visitor is away at Google. Kept in a cookie so that the callback address
 * registered with the auth service never varies.
 */
export const RETURN_COOKIE = "rl-return-to";

export function returnCookieOptions(siteUrl: string = siteConfig.url) {
  return { ...authCookieOptions(siteUrl), path: "/auth", maxAge: 10 * 60 };
}
