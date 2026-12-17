import "server-only";

// The variables of the accounts feature. The two NEXT_PUBLIC ones are safe in
// a browser; the service-role key and the admin list are read here only, on
// the server. Without the first two the site still builds and runs, and the
// account pages say that sign-in is not configured.

export type AuthEnv = {
  /** The Supabase project URL, without a trailing slash. */
  url: string;
  anonKey: string;
  /** Bypasses row-level security. Null when it is not set. */
  serviceRoleKey: string | null;
  /** Lower-case email addresses of the administrators. */
  adminEmails: string[];
};

type Env = Record<string, string | undefined>;

function value(raw: string | undefined): string | null {
  const trimmed = raw?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

/** An https URL, or http on this machine for a local Supabase stack. */
function projectUrl(raw: string | undefined): string | null {
  const text = value(raw);
  if (text === null || !URL.canParse(text)) {
    return null;
  }
  const url = new URL(text);
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) {
    return null;
  }
  return url.origin;
}

/**
 * The Supabase settings, or null while the project URL or the anon key is
 * missing. Null means "sign-in is not configured"; it is not an error.
 */
export function readAuthEnv(env: Env = process.env): AuthEnv | null {
  const url = projectUrl(env.NEXT_PUBLIC_SUPABASE_URL);
  const anonKey = value(env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  if (url === null || anonKey === null) {
    return null;
  }
  return {
    url,
    anonKey,
    serviceRoleKey: value(env.SUPABASE_SERVICE_ROLE_KEY),
    adminEmails: (env.ADMIN_EMAILS ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter((email) => email !== ""),
  };
}

export const DEV_FAKE_MODES = ["designs", "empty", "signed-out", "quota", "admin", "admin-billing"] as const;
export type DevFakeMode = (typeof DEV_FAKE_MODES)[number];

/**
 * The development-only fake data source (see supabase/README.md): a made-up
 * user, made-up designs and, in the "admin" mode, made-up figures for the
 * admin panel, so the signed-in screens can be looked at without a Supabase
 * project. It needs ACCOUNTS_DEV_FAKE set to one of the modes, and it is
 * refused in a production build and whenever NODE_ENV is not set.
 */
export function devFakeMode(env: Env = process.env): DevFakeMode | null {
  if (env.NODE_ENV !== "development") {
    return null;
  }
  const flag = value(env.ACCOUNTS_DEV_FAKE);
  return (DEV_FAKE_MODES as readonly string[]).includes(flag ?? "") ? (flag as DevFakeMode) : null;
}

/** Whether account pages can work at all: configured, or faked in development. */
export function isAuthAvailable(env: Env = process.env): boolean {
  return devFakeMode(env) !== null || readAuthEnv(env) !== null;
}
