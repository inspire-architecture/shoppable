// What the cookie notice keeps in the browser, and where it is shown. No
// server code and no React in here: the notice, the cookie policy's table and
// the tests share the one key and the one rule.

/**
 * The key in the browser's local storage that says the visitor has seen the
 * cookie notice. It is listed in the cookie policy; rename it there too.
 */
export const COOKIE_NOTICE_KEY = "rl-cookie-notice";

/**
 * The stored value. It records that the notice was read, nothing more: it is
 * not consent to anything. A consent mode must store and check a value of its
 * own (which categories, and when), never this one.
 */
const SEEN = "seen";

/**
 * Whether this browser has already dismissed the notice. False where storage
 * cannot be read (private mode, storage switched off): the notice is then
 * shown, and stays away only for the rest of the page view.
 */
export function hasSeenCookieNotice(): boolean {
  try {
    return window.localStorage.getItem(COOKIE_NOTICE_KEY) !== null;
  } catch {
    return false;
  }
}

/** Remembers the dismissal. Where storage cannot be written, nothing happens. */
export function rememberCookieNotice(): void {
  try {
    window.localStorage.setItem(COOKIE_NOTICE_KEY, SEEN);
  } catch {
    // Not remembered: the notice will be shown again on the next visit.
  }
}

/** Calls `onChange` when another tab dismisses the notice or site data is cleared. */
export function onCookieNoticeChange(onChange: () => void): () => void {
  function onStorage(event: StorageEvent) {
    if (event.key === null || event.key === COOKIE_NOTICE_KEY) {
      onChange();
    }
  }
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

export type CookieNoticePlacement = "floating" | "inline" | "none";

const LOCALE = "[a-z]{2}(?:-[a-z]{2})?";
const ADMIN_PAGE = new RegExp(`^/${LOCALE}/admin(?:/|$)`, "i");
const TOOL_PAGE = new RegExp(`^/${LOCALE}/tools/[^/]+`, "i");

/**
 * Where the notice goes on a page. It floats over the foot of the screen,
 * which moves nothing. A tool's page is as tall as the screen and keeps its
 * message box at the foot, so there the notice lies in the page instead,
 * after everything else. The admin panel never shows it.
 */
export function cookieNoticePlacement(pathname: string | null): CookieNoticePlacement {
  const path = pathname ?? "";
  if (ADMIN_PAGE.test(path)) {
    return "none";
  }
  return TOOL_PAGE.test(path) ? "inline" : "floating";
}
