import { siteConfig } from "@/config/site";
import { isLocale, type Locale } from "@/i18n/locales";

// Where a visitor goes after signing in. The value arrives in a query string,
// a form field or a cookie, so it is never trusted: only a plain path on this
// site, under one of its locales, is honoured. This file has no server code in
// it, so the header's account menu may use the same rule.

const MAX_LENGTH = 512;

/** The pages a visitor is sent away from once signed in. */
const AUTH_PAGES = new Set(["sign-in", "sign-up", "forgot-password", "reset-password"]);

function defaultReturnPath(locale: Locale): string {
  return `/${locale}/account`;
}

/**
 * The path to send a visitor to after sign-in: `raw` when it is a path on this
 * site under a known locale, the account page otherwise, in `locale` (the
 * language of the form that was sent) or else the default locale.
 *
 * Refused: absolute and protocol-relative URLs, backslashes, control
 * characters, percent-encoded slashes, backslashes and dots, dot segments,
 * fragments, and paths outside `/<locale>`.
 */
export function safeReturnPath(
  raw: string | null | undefined,
  locale: Locale = siteConfig.defaultLocale,
): string {
  const fallback = defaultReturnPath(locale);
  if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_LENGTH) {
    return fallback;
  }
  // One leading slash, then only characters a path and a query of ours use.
  if (!/^\/[A-Za-z0-9\-._~%/?=&+,:]*$/.test(raw)) {
    return fallback;
  }
  if (raw.includes("//") || /%(?:2f|5c|2e|00|0a|0d)/i.test(raw)) {
    return fallback;
  }
  const [path] = raw.split("?", 1);
  const segments = path.split("/").slice(1);
  if (!isLocale(segments[0] ?? "")) {
    return fallback;
  }
  if (segments.some((segment) => segment === "." || segment === "..")) {
    return fallback;
  }
  if (AUTH_PAGES.has(segments[1] ?? "")) {
    return fallback;
  }
  // Last, the browser's own reading of it: it must stay on this origin.
  const base = "https://site.invalid";
  let parsed: URL;
  try {
    parsed = new URL(raw, base);
  } catch {
    return fallback;
  }
  if (parsed.origin !== base || `${parsed.pathname}${parsed.search}` !== raw) {
    return fallback;
  }
  return raw;
}

/** The locale a path starts with, or the default locale. */
export function localeOfPath(path: string): Locale {
  const first = path.split("?", 1)[0].split("/")[1] ?? "";
  return isLocale(first) ? first : siteConfig.defaultLocale;
}

/** The sign-in page that returns to `returnTo` afterwards. */
export function signInPath(returnTo: string): string {
  const safe = safeReturnPath(returnTo);
  return `/${localeOfPath(safe)}/sign-in?returnTo=${encodeURIComponent(safe)}`;
}
