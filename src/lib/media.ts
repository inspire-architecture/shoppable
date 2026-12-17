// Pictures made for a visitor (their uploaded photo, the render) are stored by
// the image service on its own host. The browser must not load anything from
// another host, so they are shown through /api/media on this site. This file
// has no server code in it: the route and the workspace share the one rule.

/** Hosts the proxy fetches from: any subdomain of fal.media, nothing else. */
const ALLOWED_HOST = /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+fal\.media$/;

/**
 * The URL of a picture the proxy may fetch, or null. It must be https, on the
 * default port, without a user name or password, on a subdomain of fal.media.
 */
export function parseMediaUrl(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.port !== "") {
    return null;
  }
  if (url.username !== "" || url.password !== "") {
    return null;
  }
  return ALLOWED_HOST.test(url.hostname) ? url : null;
}

/**
 * The address on this site that shows a stored picture, or null when the
 * picture is somewhere the proxy does not fetch from. A picture without an
 * address is not shown at all.
 */
export function mediaSrc(raw: string): string | null {
  // Pictures this site serves itself: a design's picture through its own
  // route, and a small preview sent inline. Both pass unchanged.
  if (/^\/api\/designs\/[0-9a-zA-Z-]+\/picture\?/.test(raw) || raw.startsWith("data:image/jpeg;base64,")) {
    return raw;
  }
  const url = parseMediaUrl(raw);
  return url === null ? null : `/api/media?url=${encodeURIComponent(url.href)}`;
}
