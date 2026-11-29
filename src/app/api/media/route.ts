import "server-only";
import { parseMediaUrl } from "@/lib/media";

export const dynamic = "force-dynamic";

/** Renders are a few megabytes; nothing the workspace shows comes near this. */
const MAX_BYTES = 30 * 1024 * 1024;
const TIMEOUT_MS = 20_000;

/** Raster formats only. An SVG can carry script, and it would run on this origin. */
const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"]);

function refuse(status: number, error: string): Response {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

/** Passes the picture through and stops if it turns out larger than the limit. */
function capped(body: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
  let seen = 0;
  return body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        seen += chunk.byteLength;
        if (seen > MAX_BYTES) {
          controller.error(new Error("The picture is larger than the limit"));
        } else {
          controller.enqueue(chunk);
        }
      },
    }),
  );
}

/**
 * Shows a picture from the image service through this site, so that the
 * browser loads nothing from another host: `GET /api/media?url=<https URL>`.
 *
 * Only https URLs on a subdomain of fal.media are fetched; every other URL is
 * refused with 400 before any request is made. Redirects are not followed,
 * nothing of the visitor's request is passed on, and only raster images are
 * returned.
 */
export async function GET(request: Request): Promise<Response> {
  const raw = new URL(request.url).searchParams.get("url");
  const target = raw === null ? null : parseMediaUrl(raw);
  if (target === null) {
    return refuse(400, "The url must be an https address of a picture made by this site.");
  }

  let upstream: Response;
  try {
    upstream = await fetch(target.href, {
      // A redirect could lead anywhere, so it is an error, not a next hop.
      redirect: "manual",
      credentials: "omit",
      cache: "no-store",
      headers: { Accept: "image/*" },
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(TIMEOUT_MS)]),
    });
  } catch {
    return refuse(502, "The picture could not be fetched.");
  }

  if (upstream.type === "opaqueredirect" || (upstream.status >= 300 && upstream.status < 400)) {
    await upstream.body?.cancel();
    return refuse(502, "The picture could not be fetched.");
  }
  if (!upstream.ok || upstream.body === null) {
    await upstream.body?.cancel();
    const gone = upstream.status === 403 || upstream.status === 404 || upstream.status === 410;
    return gone
      ? refuse(404, "The picture is no longer there.")
      : refuse(502, "The picture could not be fetched.");
  }

  const type = (upstream.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const length = Number(upstream.headers.get("content-length") ?? "0");
  if (!IMAGE_TYPES.has(type) || (Number.isFinite(length) && length > MAX_BYTES)) {
    await upstream.body.cancel();
    return refuse(502, "The address did not return a picture this site can show.");
  }

  return new Response(capped(upstream.body), {
    headers: {
      "Content-Type": type,
      // A visitor's own picture: their browser may keep it, a shared cache may not.
      "Cache-Control": "private, max-age=3600",
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
