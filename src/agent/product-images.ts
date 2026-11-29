import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { readImageSize } from "./image-size";
import { UPLOAD_LIFETIME_SECONDS, uploadImage } from "./storage";

// The image service fetches every picture it is given, so a product's picture
// must be at an address it can reach. This site's own address is not one: on
// a preview deployment it is behind a login, and on localhost it does not
// exist for anyone else. A picture kept in public/ is therefore read from disk
// and put in fal storage, and the address storage returns is what is used.

/**
 * `/catalog-demo/<file>`: a picture in public/catalog-demo/, the one folder
 * the catalogue's own pictures are kept in. One plain file name with an image
 * extension; no "..", no further folder, nothing that leaves the folder.
 */
const LOCAL_IMAGE = /^\/catalog-demo\/([A-Za-z0-9]+(?:[._-][A-Za-z0-9]+)*\.(?:jpe?g|png|webp))$/;

const extensions = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;

/**
 * How long a stored picture's address is reused: half the time storage keeps
 * the file, so an address handed to a render has hours left, never seconds.
 */
export const PRODUCT_IMAGE_CACHE_MS = (UPLOAD_LIFETIME_SECONDS * 1000) / 2;

export type ProductImageSource =
  /** A picture on a retailer's server. The image service fetches it there. */
  | { kind: "remote"; url: string }
  /** A picture in public/ on this server, by its catalogue path. It must be stored first. */
  | { kind: "local"; path: string };

/**
 * Where a product's picture is, from the catalogue's `image` value: an https
 * URL, or a plain file under /catalog-demo/. Null for anything else, which
 * must not be used: a path with "..", another folder, an absolute file path,
 * a URL that is not https.
 */
export function productImageSource(image: string): ProductImageSource | null {
  if (image.startsWith("https://")) {
    return URL.canParse(image) && !/\s/.test(image) ? { kind: "remote", url: image } : null;
  }
  return LOCAL_IMAGE.test(image) ? { kind: "local", path: image } : null;
}

/**
 * Puts a local catalogue picture in storage and returns its address there.
 * Takes the catalogue path, for example "/catalog-demo/navy-velvet-sofa.jpg".
 * Tests inject a fake.
 */
export type StoreProductImage = (imagePath: string) => Promise<string>;

// One entry per catalogue path, shared by every request this server instance
// handles. The upload itself is kept, so requests that arrive together share
// it; a failed upload is dropped.
const cache = new Map<string, { url: Promise<string>; expiresAt: number }>();

/** Forgets every stored address. For tests. */
export function clearProductImageCache(): void {
  cache.clear();
}

async function readAndUpload(
  fileName: string,
  falKey: string,
  upload: typeof uploadImage,
): Promise<string> {
  // The folder is spelled out so that the build's file tracing can see which
  // files the server reads; next.config.ts also names it for the agent route.
  const folder = path.join(process.cwd(), "public", "catalog-demo");
  const file = path.join(folder, fileName);
  if (path.dirname(file) !== folder) {
    throw new Error("The product image is outside the catalogue folder");
  }
  const bytes = new Uint8Array(await readFile(file));
  const image = readImageSize(bytes);
  if (image === null) {
    throw new Error("The product image file is not an image");
  }
  const type = image.type;
  return upload(new File([bytes], `product.${extensions[type]}`, { type }), falKey);
}

export function createProductImageStore(options: {
  falKey: string;
  /** Stores a file and returns its URL. fal storage unless a test says otherwise. */
  upload?: typeof uploadImage;
  now?: () => number;
}): StoreProductImage {
  const upload = options.upload ?? uploadImage;
  const now = options.now ?? Date.now;

  return (imagePath) => {
    const fileName = LOCAL_IMAGE.exec(imagePath)?.[1];
    if (fileName === undefined) {
      return Promise.reject(new Error("The product image is not a catalogue picture"));
    }

    const startedAt = now();
    const known = cache.get(imagePath);
    if (known && startedAt < known.expiresAt) {
      return known.url;
    }

    const url = readAndUpload(fileName, options.falKey, upload);
    const entry = { url, expiresAt: startedAt + PRODUCT_IMAGE_CACHE_MS };
    cache.set(imagePath, entry);
    url.catch(() => {
      if (cache.get(imagePath) === entry) {
        cache.delete(imagePath);
      }
    });
    return url;
  };
}
