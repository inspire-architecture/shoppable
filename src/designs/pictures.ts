import { parseMediaUrl } from "@/lib/media";
import type { PictureKind } from "./types";

// The pictures of a saved design: where they are kept in the private bucket,
// how they are fetched from the image service to be copied there, and the
// address on this site that shows one. No server-only code, so pages and the
// store share it.

/** The largest picture that is copied. The bucket has the same limit. */
export const MAX_PICTURE_BYTES = 20 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 20_000;

/** Raster formats only, and only the ones the bucket accepts. */
const EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function isStorablePictureType(type: string): boolean {
  return Object.hasOwn(EXTENSIONS, type);
}

/**
 * Where a design's picture is kept: `<user id>/<design id>/<kind>.<ext>`. The
 * first folder is the user's id, which is what the bucket's read policy checks.
 */
export function picturePath(userId: string, designId: string, kind: PictureKind, type: string): string {
  return `${userId}/${designId}/${kind}.${EXTENSIONS[type] ?? "jpg"}`;
}

/**
 * The address on this site that shows a saved design's picture to its owner.
 * The route checks the session; the address itself gives nothing away.
 */
export function pictureSrc(designId: string, kind: PictureKind): string {
  return `/api/designs/${designId}/picture?kind=${kind}`;
}

/**
 * Why a picture could not be copied. The message never contains the picture's
 * address, so it is safe to log.
 */
export class PictureCopyError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "PictureCopyError";
  }
}

/**
 * Fetches a picture from the image service, to be copied into the bucket.
 * Only https addresses on the image service's own host are fetched, redirects
 * are not followed, and what comes back must be a raster image within the
 * size limit.
 */
export async function fetchRemotePicture(raw: string): Promise<Blob> {
  const url = parseMediaUrl(raw);
  if (url === null) {
    throw new PictureCopyError("the picture is not kept by the image service");
  }

  let response: Response;
  try {
    response = await fetch(url.href, {
      redirect: "manual",
      credentials: "omit",
      cache: "no-store",
      headers: { Accept: "image/*" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch {
    throw new PictureCopyError("the image service could not be reached");
  }
  if (!response.ok) {
    await response.body?.cancel();
    throw new PictureCopyError(`the image service answered with status ${response.status}`);
  }

  const type = (response.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  const declared = Number(response.headers.get("content-length") ?? "0");
  if (!isStorablePictureType(type)) {
    await response.body?.cancel();
    throw new PictureCopyError("the image service did not return a picture that can be kept");
  }
  if (Number.isFinite(declared) && declared > MAX_PICTURE_BYTES) {
    await response.body?.cancel();
    throw new PictureCopyError("the picture is larger than the limit");
  }

  const bytes = await response.arrayBuffer();
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_PICTURE_BYTES) {
    throw new PictureCopyError("the picture is empty or larger than the limit");
  }
  return new Blob([bytes], { type });
}
