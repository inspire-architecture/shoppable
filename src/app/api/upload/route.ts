import { checkAccess } from "@/agent/access";
import { readAgentEnv } from "@/agent/config";
import { readImageSize } from "@/agent/image-size";
import { describeFailure } from "@/agent/log";
import { uploadImage } from "@/agent/storage";

export const dynamic = "force-dynamic";

/**
 * The largest file taken: 4 MB. A function on Vercel is not given a request
 * body over about 4.5 MB, so a larger limit could not be kept there. The
 * workspace makes every picture smaller than this before it sends it
 * (src/components/workspace/prepare-image.ts).
 */
const MAX_BYTES = 4 * 1024 * 1024;
/** Room for the multipart boundaries and headers around a file of the largest size. */
const MAX_BODY_BYTES = MAX_BYTES + 64 * 1024;

const tooLarge = "The file is too large. Upload an image of at most 4 MB.";
const notAnImage = "The file is not an image we can use. Upload a JPEG, PNG or WebP image.";
const noFile = "No file was sent. Send the image as the form field “file”.";

const extensions = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;

function refuse(status: number, error: string): Response {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

/**
 * Takes one image as the multipart form field `file`, stores it in fal storage
 * and returns `{ url, width, height }`. The width and height are those of the
 * picture as displayed; the workspace sends them back with the URL so that a
 * render keeps the photo's aspect ratio.
 *
 * Only for a signed-in user whose email address is confirmed: 401 otherwise,
 * before the body is read.
 */
export async function POST(request: Request): Promise<Response> {
  const access = await checkAccess(request);
  if ("denied" in access) {
    return access.denied;
  }

  const announced = Number(request.headers.get("content-length"));
  if (Number.isFinite(announced) && announced > MAX_BODY_BYTES) {
    return refuse(400, tooLarge);
  }

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return refuse(400, noFile);
  }
  if (file === null || typeof file === "string") {
    return refuse(400, noFile);
  }
  if (file.size > MAX_BYTES) {
    return refuse(400, tooLarge);
  }

  // What the file is, is read from its bytes. Its name and declared type are
  // the uploader's word and are not used.
  const bytes = new Uint8Array(await file.arrayBuffer());
  const image = readImageSize(bytes);
  if (image === null) {
    return refuse(400, notAnImage);
  }

  const { falKey } = readAgentEnv();
  if (falKey === null) {
    return refuse(503, "Image storage is not connected.");
  }

  try {
    const stored = new File([bytes], `upload.${extensions[image.type]}`, { type: image.type });
    const url = await uploadImage(stored, falKey);
    return Response.json(
      { url, width: image.width, height: image.height },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error(`[upload] storage failed: ${describeFailure(error)}`);
    return refuse(502, "The image could not be stored. Please try again.");
  }
}
