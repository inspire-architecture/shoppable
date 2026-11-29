// Makes a chosen picture ready to send, in the browser. A phone photo is often
// 5 to 15 MB, and the upload endpoint takes 4 MB: a request body larger than
// about 4.5 MB never reaches a function on Vercel. So every picture is drawn
// on a canvas at no more than 2048 px on the long side, which is all a render
// uses, and encoded as a JPEG.
//
// What touches the browser's decoding and canvas is in `ImageTools`, three
// small functions, so that the rest can be tested without a browser.

import { MAX_UPLOAD_BYTES } from "./upload";

/** The longest side of a prepared picture, in pixels. A smaller picture is not enlarged. */
export const MAX_LONG_SIDE = 2048;

/** The JPEG qualities tried in turn, until the picture is small enough to send. */
export const JPEG_QUALITIES = [0.9, 0.8, 0.7, 0.6] as const;

/** A picture as the browser decoded it, turned the way its EXIF orientation says. */
export type DecodedImage = {
  width: number;
  height: number;
  source: CanvasImageSource;
  /** Frees what the browser holds for the picture. */
  close(): void;
};

/** The browser's part of the work. Tests inject fakes. */
export type ImageTools = {
  /** Decodes with createImageBitmap. Null in a browser that has no such function. */
  bitmap: ((file: Blob) => Promise<DecodedImage>) | null;
  /** Decodes with an <img> element: the way that works where `bitmap` does not. */
  element: (file: Blob) => Promise<DecodedImage>;
  /** Draws the picture at a size and encodes it as a JPEG. Null when the canvas cannot. */
  toJpeg: (
    image: DecodedImage,
    width: number,
    height: number,
    quality: number,
  ) => Promise<Blob | null>;
};

/**
 * Why a picture could not be made ready. Each is a key of the workspace's
 * attachment labels.
 */
export type PrepareProblem =
  /** The file is not an image, or not one that can be decoded. */
  | "notImage"
  /** A HEIC or HEIF photo in a browser that cannot decode one. */
  | "heic"
  /** Over the upload limit even at the lowest quality. */
  | "tooLarge"
  /** The browser could not draw or encode the picture. */
  | "prepareFailed";

export type PreparedImage =
  | {
      ok: true;
      /** The JPEG to upload. */
      file: File;
      width: number;
      height: number;
    }
  | { ok: false; problem: PrepareProblem };

// The declared types worth decoding. HEIC is here because Safari decodes it;
// elsewhere it fails to decode and the user is asked for a JPEG or PNG.
const DECODABLE_TYPE = /^image\/(jpeg|png|webp|hei[cf](-sequence)?)$/i;
const HEIC_TYPE = /^image\/hei[cf]/i;
const HEIC_NAME = /\.hei[cf]$/i;

function isHeic(file: File): boolean {
  return HEIC_TYPE.test(file.type) || HEIC_NAME.test(file.name);
}

/** The size to draw a picture at: its own, or scaled so the long side is 2048 px. */
export function targetSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, MAX_LONG_SIDE / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

function jpegName(name: string): string {
  const base = name.replace(/\.[^./\\]*$/, "");
  return `${base === "" ? "photo" : base}.jpg`;
}

/** The browser's own decoding and canvas. */
export function browserImageTools(): ImageTools {
  return {
    bitmap:
      typeof createImageBitmap === "function"
        ? async (file) => {
            // "from-image": a photo taken with the phone upright comes out upright.
            const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
            return {
              width: bitmap.width,
              height: bitmap.height,
              source: bitmap,
              close: () => bitmap.close(),
            };
          }
        : null,

    element: (file) =>
      new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const fail = () => {
          URL.revokeObjectURL(url);
          reject(new Error("The browser could not decode the picture"));
        };
        // An <img> applies the EXIF orientation itself, also when drawn on a canvas.
        const img = new Image();
        img.onload = () => {
          if (img.naturalWidth > 0 && img.naturalHeight > 0) {
            resolve({
              width: img.naturalWidth,
              height: img.naturalHeight,
              source: img,
              close: () => URL.revokeObjectURL(url),
            });
          } else {
            fail();
          }
        };
        img.onerror = fail;
        img.src = url;
      }),

    toJpeg: (image, width, height, quality) =>
      new Promise((resolve) => {
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext("2d");
        if (context === null) {
          resolve(null);
          return;
        }
        // White behind a picture with transparency: JPEG has none.
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, width, height);
        context.drawImage(image.source, 0, 0, width, height);
        canvas.toBlob(resolve, "image/jpeg", quality);
      }),
  };
}

async function decode(file: File, tools: ImageTools): Promise<DecodedImage | null> {
  if (tools.bitmap !== null) {
    try {
      return await tools.bitmap(file);
    } catch {
      // Some browsers decode with <img> what createImageBitmap refuses.
    }
  }
  try {
    return await tools.element(file);
  } catch {
    return null;
  }
}

/**
 * Makes a chosen file ready to upload: a JPEG of at most 2048 px on the long
 * side and at most 4 MB, turned the way the photo is meant to be seen. A
 * picture that is already small is not enlarged, but it is still re-encoded,
 * so what is sent is always a JPEG without the camera's metadata.
 * Never rejects.
 */
export async function prepareImage(
  file: File,
  tools: ImageTools = browserImageTools(),
): Promise<PreparedImage> {
  // A file without a declared type is tried: whether it decodes decides.
  if (file.type !== "" && !DECODABLE_TYPE.test(file.type)) {
    return { ok: false, problem: "notImage" };
  }

  const image = await decode(file, tools);
  if (image === null || !(image.width > 0) || !(image.height > 0)) {
    image?.close();
    return { ok: false, problem: isHeic(file) ? "heic" : "notImage" };
  }

  try {
    const { width, height } = targetSize(image.width, image.height);
    for (const quality of JPEG_QUALITIES) {
      const blob = await tools.toJpeg(image, width, height, quality);
      if (blob === null) {
        return { ok: false, problem: "prepareFailed" };
      }
      if (blob.size <= MAX_UPLOAD_BYTES) {
        return {
          ok: true,
          file: new File([blob], jpegName(file.name), { type: "image/jpeg" }),
          width,
          height,
        };
      }
    }
    return { ok: false, problem: "tooLarge" };
  } catch {
    return { ok: false, problem: "prepareFailed" };
  } finally {
    image.close();
  }
}
