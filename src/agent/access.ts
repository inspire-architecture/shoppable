import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { readAgentEnv } from "./config";

export const ACCESS_HEADER = "x-access-code";

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

/**
 * Guards an agent endpoint. Returns a 401 response when the request does not
 * carry the right `x-access-code`, and null when it may go ahead. Call it
 * before any other work. While no access code is configured nobody gets in.
 */
export function checkAccess(request: Request): Response | null {
  const expected = readAgentEnv().accessCode;
  const given = request.headers.get(ACCESS_HEADER) ?? "";

  // Both sides are hashed first, so the comparison takes the same time for a
  // code of any length and for no configured code at all.
  const matches = timingSafeEqual(digest(given), digest(expected ?? ""));
  if (expected !== null && matches) {
    return null;
  }
  return Response.json(
    { error: "A valid access code is required." },
    { status: 401, headers: { "Cache-Control": "no-store" } },
  );
}
