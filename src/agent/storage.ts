import "server-only";
import { createFalClient } from "@fal-ai/client";

/**
 * How long an uploaded photo is kept in fal storage. A conversation lives in
 * the browser, so a photo is only needed while that conversation goes on.
 */
const UPLOAD_LIFETIME = "1d";

/** Stores an image in fal storage and returns its URL. */
export async function uploadImage(file: Blob, falKey: string): Promise<string> {
  const fal = createFalClient({ credentials: falKey });
  return fal.storage.upload(file, { lifecycle: { expiresIn: UPLOAD_LIFETIME } });
}
