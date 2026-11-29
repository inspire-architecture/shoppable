// The access code of the agent endpoints, as the workspace handles it. It is
// typed in by the visitor, kept for the browser session only, and sent as a
// header. It is never part of the page or of a URL.

export const ACCESS_HEADER = "x-access-code";
export const ACCESS_STORAGE_KEY = "tools-access-code";

/** The code kept for this browser session, or null. */
export function readAccessCode(): string | null {
  try {
    const code = sessionStorage.getItem(ACCESS_STORAGE_KEY);
    return code !== null && code !== "" ? code : null;
  } catch {
    // Storage can be blocked. The code is then asked for on every visit.
    return null;
  }
}

export function storeAccessCode(code: string): void {
  try {
    sessionStorage.setItem(ACCESS_STORAGE_KEY, code);
  } catch {
    // Blocked storage: the code lives in memory for this page only.
  }
}

export function forgetAccessCode(): void {
  try {
    sessionStorage.removeItem(ACCESS_STORAGE_KEY);
  } catch {
    // Nothing was stored.
  }
}

/**
 * Asks the server whether it accepts a code, without starting an agent. The
 * agent endpoint checks the code before anything else and answers 401 for a
 * wrong one; an empty body is turned away right after that check, so the
 * request costs nothing.
 */
export async function checkAccessCode(
  toolSlug: string,
  code: string,
  signal?: AbortSignal,
): Promise<"accepted" | "rejected" | "failed"> {
  try {
    const response = await fetch(`/api/agent/${encodeURIComponent(toolSlug)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", [ACCESS_HEADER]: code },
      body: "{}",
      cache: "no-store",
      signal,
    });
    await response.body?.cancel().catch(() => {});
    return response.status === 401 ? "rejected" : "accepted";
  } catch {
    return "failed";
  }
}
