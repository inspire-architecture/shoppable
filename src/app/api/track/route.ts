import { isSameOrigin } from "@/auth/same-origin";
import { siteConfig } from "@/config/site";
import { getUsageSource } from "@/usage/current-source";
import { clientIp, countryOf, isBot, referrerHost, trackedPath, visitorHash } from "@/usage/track";

export const dynamic = "force-dynamic";

/** A path and a referrer are far smaller than this. */
const MAX_BODY_BYTES = 4 * 1024;

function done(status = 204): Response {
  return new Response(null, { status, headers: { "Cache-Control": "no-store" } });
}

function ownHosts(request: Request): string[] {
  return [new URL(siteConfig.url).host, new URL(request.url).host, request.headers.get("host") ?? ""].filter(
    (host) => host !== "",
  );
}

/**
 * The site's own count of page views: `POST /api/track` with
 * `{ path, referrer }`, sent once per page view by the page itself
 * (src/components/track-page-view.tsx). First-party and cookieless.
 *
 * What is stored: the path (no query string), the host of the referrer, the
 * country the host's edge reports, the UTC day, and a hash that tells one
 * visitor from another for that day only. The IP address is used for that
 * hash and is never stored or logged. Robots, the admin panel and API paths
 * are not counted, and nothing at all happens while sign-in is not
 * configured. The answer is always empty.
 */
export async function POST(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) {
    return done(403);
  }
  const userAgent = request.headers.get("user-agent");
  if (isBot(userAgent)) {
    return done();
  }

  const announced = Number(request.headers.get("content-length"));
  if (Number.isFinite(announced) && announced > MAX_BODY_BYTES) {
    return done(400);
  }
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) {
      return done(400);
    }
    body = JSON.parse(text);
  } catch {
    return done(400);
  }
  const fields = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  const path = trackedPath(fields.path);
  if (path === null) {
    return done();
  }

  try {
    const source = await getUsageSource();
    if (source === null) {
      return done();
    }
    const now = new Date();
    const day = now.toISOString().slice(0, 10);
    await source.insertPageView({
      path,
      referrerHost: referrerHost(fields.referrer, ownHosts(request)),
      country: countryOf(request.headers.get("x-vercel-ip-country")),
      visitorHash: visitorHash({
        ip: clientIp(request.headers),
        userAgent: userAgent ?? "",
        day,
        secret: process.env.VISITOR_SALT_SECRET?.trim() || null,
      }),
      day,
      createdAt: now.toISOString(),
    });
  } catch {
    // A view that is not counted is not worth an error, and nothing about the
    // visitor goes to the log.
  }
  return done();
}
