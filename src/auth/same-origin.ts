/**
 * Whether a request that changes something was sent by a page of this site.
 * Route handlers have no check of their own (server actions do), so each one
 * that changes state calls this first.
 *
 * A browser sends `Origin` with every POST; it must name this host. Without
 * that header the request passes only when the browser itself says it is
 * same-origin (`Sec-Fetch-Site`). Anything else is refused.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (origin === null) {
    return request.headers.get("sec-fetch-site") === "same-origin";
  }
  if (!URL.canParse(origin)) {
    return false;
  }
  const hosts = new Set(
    [
      new URL(request.url).host,
      request.headers.get("host"),
      request.headers.get("x-forwarded-host")?.split(",")[0]?.trim(),
    ].filter((host): host is string => typeof host === "string" && host !== ""),
  );
  return hosts.has(new URL(origin).host);
}
