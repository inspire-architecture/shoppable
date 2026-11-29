import "server-only";
import { createFalClient } from "@fal-ai/client";

/**
 * How long an uploaded picture is kept in fal storage: one day. A conversation
 * lives in the browser, so a photo is only needed while that conversation goes
 * on. Whatever remembers a stored URL must forget it well before this.
 */
export const UPLOAD_LIFETIME_SECONDS = 24 * 60 * 60;

/** Stores an image in fal storage and returns its URL. */
export async function uploadImage(file: Blob, falKey: string): Promise<string> {
  const fal = createFalClient({ credentials: falKey });
  return fal.storage.upload(file, { lifecycle: { expiresIn: UPLOAD_LIFETIME_SECONDS } });
}
