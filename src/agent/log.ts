import "server-only";

/**
 * What to write to the server log about a failed call to an outside service:
 * the kind of error and its HTTP status, never its message. A message can
 * quote the request, and so a key.
 */
export function describeFailure(error: unknown): string {
  if (!(error instanceof Error)) {
    return "unknown failure";
  }
  const status =
    "status" in error && typeof error.status === "number" ? ` (status ${error.status})` : "";
  return `${error.name}${status}`;
}
