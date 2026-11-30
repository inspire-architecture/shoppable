// Sends one picture to the upload endpoint. XMLHttpRequest is used because it
// reports how much of the file has been sent; fetch does not.

/**
 * The limit of the upload endpoint: 4 MB, because a function on Vercel is not
 * given a request body over about 4.5 MB. A picture is made to fit before it
 * is sent, see prepare-image.ts.
 */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
/** The kinds of file the file picker offers. */
export const UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export type UploadResult =
  | { ok: true; url: string; width: number; height: number }
  | {
      ok: false;
      /** "refused": the server answered with an error. "network": no answer. "aborted": cancelled here. */
      reason: "refused" | "network" | "aborted";
      status: number;
      /** The server's readable message, when it sent one. */
      message: string | null;
    };

function isSide(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

function readAnswer(status: number, text: string): UploadResult {
  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {
    // Not JSON: a proxy's error page, for example.
  }
  const record = typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
  if (status >= 200 && status < 300) {
    const { url, width, height } = record;
    if (typeof url === "string" && url.startsWith("https://") && isSide(width) && isSide(height)) {
      return { ok: true, url, width, height };
    }
    return { ok: false, reason: "refused", status, message: null };
  }
  const message = typeof record.error === "string" && record.error !== "" ? record.error : null;
  return { ok: false, reason: "refused", status, message };
}

/**
 * Uploads a picture as the form field `file`: the picture as prepare-image.ts
 * made it ready, not the file the user chose. The session cookie goes with
 * it, as with every request to this site; the endpoint answers 401 for a
 * visitor who is not signed in. Never rejects.
 */
export function uploadImage(
  file: File,
  options: { onProgress?: (share: number) => void; signal?: AbortSignal } = {},
): Promise<UploadResult> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    const failed = (reason: "network" | "aborted"): UploadResult => ({
      ok: false,
      reason,
      status: 0,
      message: null,
    });

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        options.onProgress?.(Math.min(1, event.loaded / event.total));
      }
    };
    xhr.onload = () => resolve(readAnswer(xhr.status, xhr.responseText));
    xhr.onerror = () => resolve(failed("network"));
    xhr.onabort = () => resolve(failed("aborted"));

    const form = new FormData();
    form.set("file", file);
    xhr.open("POST", "/api/upload");
    xhr.send(form);

    if (options.signal?.aborted) {
      xhr.abort();
    } else {
      options.signal?.addEventListener("abort", () => xhr.abort(), { once: true });
    }
  });
}
