import "server-only";
import { getSession } from "@/auth/session";
import { getBillingSource } from "@/billing/current-source";
import { isStorablePictureType } from "@/designs/pictures";
import { openDesignPicture } from "@/designs/store";
import { isPictureKind } from "@/designs/types";

export const dynamic = "force-dynamic";

/**
 * One answer for everything that is not the visitor's own picture: signed
 * out, no such design, somebody else's design, pictures that were not kept.
 * A caller cannot tell from it whether a design id exists.
 */
function notFound(): Response {
  return Response.json(
    { error: "There is no such picture." },
    { status: 404, headers: { "Cache-Control": "private, no-store" } },
  );
}

/**
 * Shows a saved design's picture to its owner:
 * `GET /api/designs/<design id>/picture?kind=render|photo&size=full&download=1`.
 * A render that is not paid for comes at preview size, and `size=full` is not
 * found for it (see `openDesignPicture`).
 *
 * The pictures are in a private bucket. The server reads the design as the
 * signed-in user (the user id comes from the session, the design id from the
 * address), has the storage sign the path for a minute, fetches it and passes
 * the bytes on, so the browser loads nothing from another host and never sees
 * the signed address.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await params;
  const query = new URL(request.url).searchParams;
  const kind = query.get("kind") ?? "render";
  const size = query.get("size") === "full" ? "full" : "shown";
  const download = query.get("download") === "1";
  if (!isPictureKind(kind)) {
    return notFound();
  }

  const session = await getSession();
  if (session === null) {
    return notFound();
  }

  let picture: Response | null;
  try {
    picture = await openDesignPicture(session.userId, id, kind, size);
  } catch {
    return notFound();
  }
  if (picture === null || picture.body === null) {
    return notFound();
  }

  const type = (picture.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!isStorablePictureType(type)) {
    await picture.body.cancel();
    return notFound();
  }

  // While payments are on, a render's size changes when it is paid for or
  // refunded at the same address: the browser checks again every time.
  const paid = kind === "render" && (await getBillingSource().catch(() => null)) !== null;

  return new Response(picture.body, {
    headers: {
      "Content-Type": type,
      // The owner's own picture: their browser may keep it, a shared cache may not.
      "Cache-Control": paid ? "private, no-cache" : "private, max-age=3600",
      "Content-Disposition": download ? `attachment; filename="design-${id}.jpg"` : "inline",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
