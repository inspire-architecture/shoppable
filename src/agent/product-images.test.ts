// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  PRODUCT_IMAGE_CACHE_MS,
  clearProductImageCache,
  createProductImageStore,
  productImageSource,
} from "./product-images";
import { UPLOAD_LIFETIME_SECONDS } from "./storage";

const FAL = "fal-test-key-id:fal-test-key-secret";
const SOFA = "/catalog-demo/navy-velvet-sofa.jpg";
const LAMP = "/catalog-demo/chrome-arc-floor-lamp.jpg";

function onDisk(imagePath: string): Buffer {
  return readFileSync(path.join(process.cwd(), "public", imagePath));
}

/** Stands in for fal storage: records what was uploaded and names it by count. */
function fakeUpload() {
  const uploads: { file: Blob; falKey: string }[] = [];
  const upload = vi.fn(async (file: Blob, falKey: string) => {
    uploads.push({ file, falKey });
    return `https://storage.example/files/${uploads.length}.jpg`;
  });
  return { upload, uploads };
}

beforeEach(() => {
  clearProductImageCache();
});

describe("productImageSource", () => {
  it("takes an https URL as it is", () => {
    expect(productImageSource("https://cdn.retailer.example/p/sofa.jpg?w=1200")).toEqual({
      kind: "remote",
      url: "https://cdn.retailer.example/p/sofa.jpg?w=1200",
    });
  });

  it("takes a plain file under /catalog-demo/ as a local picture", () => {
    expect(productImageSource(SOFA)).toEqual({ kind: "local", path: SOFA });
    expect(productImageSource("/catalog-demo/Lamp_2.v1.png")).toEqual({
      kind: "local",
      path: "/catalog-demo/Lamp_2.v1.png",
    });
  });

  it("refuses everything else", () => {
    const refused = [
      "",
      "/",
      "/catalog-demo/",
      "/catalog-demo/../../.env",
      "/catalog-demo/../catalog-demo/navy-velvet-sofa.jpg",
      "/catalog-demo/..jpg",
      "/catalog-demo/a..b.jpg",
      "/catalog-demo/sub/navy-velvet-sofa.jpg",
      "/catalog-demo/%2e%2e/secret.jpg",
      "/catalog-demo/.hidden.jpg",
      "/catalog-demo/navy-velvet-sofa.jpg?x=1",
      "/catalog-demo/navy-velvet-sofa.jpg\u0000.txt",
      "/catalog-demo/notes.txt",
      "/catalog-demo\\..\\secret.jpg",
      "catalog-demo/navy-velvet-sofa.jpg",
      "../catalog-demo/navy-velvet-sofa.jpg",
      "/designs/box-room-home-office/before.jpg",
      "/etc/passwd",
      "/home/user/shoppable/public/catalog-demo/navy-velvet-sofa.jpg",
      "//evil.example/catalog-demo/navy-velvet-sofa.jpg",
      "http://cdn.retailer.example/p/sofa.jpg",
      "HTTP://cdn.retailer.example/p/sofa.jpg",
      "ftp://cdn.retailer.example/p/sofa.jpg",
      "file:///etc/passwd",
      "data:image/jpeg;base64,AAAA",
      "https://",
      "https:/catalog-demo/navy-velvet-sofa.jpg",
      " https://cdn.retailer.example/p/sofa.jpg",
    ];
    for (const image of refused) {
      expect(productImageSource(image), JSON.stringify(image)).toBeNull();
    }
  });
});

describe("createProductImageStore", () => {
  it("reads the picture from public/ on disk and uploads it to storage with the key", async () => {
    const { upload, uploads } = fakeUpload();
    const store = createProductImageStore({ falKey: FAL, upload });

    expect(await store(SOFA)).toBe("https://storage.example/files/1.jpg");

    expect(uploads).toHaveLength(1);
    expect(uploads[0].falKey).toBe(FAL);
    expect(uploads[0].file.type).toBe("image/jpeg");
    const sent = Buffer.from(await uploads[0].file.arrayBuffer());
    expect(sent.equals(onDisk(SOFA))).toBe(true);
  });

  it("uploads a picture once and reuses its URL afterwards, also across stores", async () => {
    const { upload } = fakeUpload();
    const store = createProductImageStore({ falKey: FAL, upload });

    const first = await store(SOFA);
    const lamp = await store(LAMP);
    const again = await store(SOFA);
    const elsewhere = await createProductImageStore({ falKey: FAL, upload })(SOFA);

    expect(again).toBe(first);
    expect(elsewhere).toBe(first);
    expect(lamp).not.toBe(first);
    expect(upload).toHaveBeenCalledTimes(2);
  });

  it("shares one upload between requests that arrive together", async () => {
    const { upload } = fakeUpload();
    const store = createProductImageStore({ falKey: FAL, upload });

    const urls = await Promise.all([store(SOFA), store(SOFA), store(SOFA)]);

    expect(new Set(urls).size).toBe(1);
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it("forgets a URL well before storage deletes the file, and uploads again", async () => {
    // The cache must run out first, with hours to spare for a render.
    expect(PRODUCT_IMAGE_CACHE_MS).toBeLessThanOrEqual((UPLOAD_LIFETIME_SECONDS * 1000) / 2);

    const { upload } = fakeUpload();
    let now = 1_000_000;
    const store = createProductImageStore({ falKey: FAL, upload, now: () => now });

    const first = await store(SOFA);
    now += PRODUCT_IMAGE_CACHE_MS - 1;
    expect(await store(SOFA)).toBe(first);
    expect(upload).toHaveBeenCalledTimes(1);

    now += 1;
    const second = await store(SOFA);
    expect(second).not.toBe(first);
    expect(upload).toHaveBeenCalledTimes(2);

    // The new URL is the cached one from here on.
    expect(await store(SOFA)).toBe(second);
    expect(upload).toHaveBeenCalledTimes(2);
  });

  it("does not remember a failed upload", async () => {
    const upload = vi
      .fn<(file: Blob, falKey: string) => Promise<string>>()
      .mockRejectedValueOnce(new Error("storage is down"))
      .mockResolvedValue("https://storage.example/files/ok.jpg");
    const store = createProductImageStore({ falKey: FAL, upload });

    await expect(store(SOFA)).rejects.toThrow("storage is down");
    expect(await store(SOFA)).toBe("https://storage.example/files/ok.jpg");
    expect(upload).toHaveBeenCalledTimes(2);
  });

  it("refuses a path outside the allowed folder without reading or uploading anything", async () => {
    const { upload } = fakeUpload();
    const store = createProductImageStore({ falKey: FAL, upload });

    for (const image of ["/catalog-demo/../../package.json", "/etc/passwd", "https://x.example/a.jpg"]) {
      await expect(store(image), image).rejects.toThrow(/not a catalogue picture/);
    }
    expect(upload).not.toHaveBeenCalled();
  });

  it("fails for a file that is missing or is not an image, without uploading", async () => {
    const { upload } = fakeUpload();
    const store = createProductImageStore({ falKey: FAL, upload });

    await expect(store("/catalog-demo/no-such-product.jpg")).rejects.toThrow();
    expect(upload).not.toHaveBeenCalled();
  });
});
