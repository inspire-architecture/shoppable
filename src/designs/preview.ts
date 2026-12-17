import "server-only";
import sharp from "sharp";
import type { Project } from "@/billing/source";
import { fetchRemotePicture } from "./pictures";
import type { StoredDesign } from "./types";

/** The long side of a free design's picture, in pixels. */
export const PREVIEW_LONG_SIDE = 1024;
const PREVIEW_QUALITY = 80;

/** The picture at preview size: a JPEG whose long side is at most 1024 px, never enlarged. */
export async function resizeToPreview(bytes: Uint8Array): Promise<Uint8Array> {
  const out = await sharp(bytes)
    .rotate()
    .resize({ width: PREVIEW_LONG_SIDE, height: PREVIEW_LONG_SIDE, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: PREVIEW_QUALITY })
    .toBuffer();
  return new Uint8Array(out);
}

/** A remote picture at preview size as a data URL, or null when it cannot be read. */
export async function previewDataUrl(imageUrl: string): Promise<string | null> {
  try {
    const blob = await fetchRemotePicture(imageUrl);
    const small = await resizeToPreview(new Uint8Array(await blob.arrayBuffer()));
    return `data:image/jpeg;base64,${Buffer.from(small).toString("base64")}`;
  } catch {
    return null;
  }
}

/**
 * Whether a design's render is shown at full size: a design made with a paid
 * project while that project is active, or a free design made while payments
 * were off. `project` is the design's project, or null when there is none or
 * payments are off.
 */
export function designShownFull(design: StoredDesign, project: Project | null): boolean {
  if (design.projectId !== null) {
    return project !== null && project.id === design.projectId && project.status === "active";
  }
  return !design.preview;
}
