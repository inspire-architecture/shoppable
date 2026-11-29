import { afterEach, describe, expect, it, vi } from "vitest";
import {
  JPEG_QUALITIES,
  MAX_LONG_SIDE,
  browserImageTools,
  type DecodedImage,
  type ImageTools,
  prepareImage,
} from "./prepare-image";
import { FakeImage, imageFile } from "./test-helpers";
import { MAX_UPLOAD_BYTES } from "./upload";

/**
 * Stands in for the browser's decoding and canvas: a picture of the given
 * size, and JPEGs whose byte size the test chooses per quality.
 */
function fakeTools(
  options: {
    width?: number;
    height?: number;
    /** The size in bytes of the JPEG made at a quality. */
    bytesAt?: (quality: number) => number;
    bitmap?: ImageTools["bitmap"];
    element?: ImageTools["element"];
  } = {},
) {
  const closed = vi.fn();
  const decoded: DecodedImage = {
    width: options.width ?? 1200,
    height: options.height ?? 900,
    source: {} as CanvasImageSource,
    close: closed,
  };
  const encodes: { width: number; height: number; quality: number }[] = [];
  const tools: ImageTools = {
    bitmap: options.bitmap === undefined ? vi.fn(async () => decoded) : options.bitmap,
    element: options.element ?? vi.fn(async () => decoded),
    toJpeg: vi.fn(async (_image, width, height, quality) => {
      encodes.push({ width, height, quality });
      const size = options.bytesAt?.(quality) ?? 1000;
      return new Blob([new Uint8Array(size)], { type: "image/jpeg" });
    }),
  };
  return { tools, encodes, closed, decoded };
}

const cannotDecode = async (): Promise<DecodedImage> => {
  throw new DOMException("The source image could not be decoded.", "InvalidStateError");
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("prepareImage", () => {
  it("scales a 4000×3000 photo down to 2048×1536 and encodes it as a JPEG at quality 0.9", async () => {
    const { tools, encodes, decoded } = fakeTools({ width: 4000, height: 3000 });
    const original = imageFile("IMG_0001.jpg", "image/jpeg", 9_000_000);

    const result = await prepareImage(original, tools);

    expect(encodes).toEqual([{ width: 2048, height: 1536, quality: 0.9 }]);
    expect(tools.toJpeg).toHaveBeenCalledWith(decoded, 2048, 1536, 0.9);
    expect(result).toMatchObject({ ok: true, width: 2048, height: 1536 });
    if (!result.ok) {
      throw new Error("expected a prepared picture");
    }
    expect(result.file).not.toBe(original);
    expect(result.file.type).toBe("image/jpeg");
    expect(result.file.size).toBe(1000);
    expect(result.file.name).toBe("IMG_0001.jpg");
  });

  it("scales by the long side, also for a portrait photo", async () => {
    const { tools, encodes } = fakeTools({ width: 3024, height: 4032 });

    const result = await prepareImage(imageFile(), tools);

    expect(MAX_LONG_SIDE).toBe(2048);
    expect(encodes[0]).toMatchObject({ width: 1536, height: 2048 });
    expect(result).toMatchObject({ ok: true, width: 1536, height: 2048 });
  });

  it("does not enlarge a 1200×900 picture, but still makes a JPEG of it", async () => {
    const { tools, encodes } = fakeTools({ width: 1200, height: 900 });

    const result = await prepareImage(imageFile("plan.png", "image/png"), tools);

    expect(encodes).toEqual([{ width: 1200, height: 900, quality: 0.9 }]);
    expect(result).toMatchObject({ ok: true, width: 1200, height: 900 });
    if (result.ok) {
      expect(result.file.type).toBe("image/jpeg");
      expect(result.file.name).toBe("plan.jpg");
    }
  });

  it("leaves a picture of exactly 2048 px on the long side at its size", async () => {
    const { tools, encodes } = fakeTools({ width: 2048, height: 1365 });
    await prepareImage(imageFile(), tools);
    expect(encodes[0]).toMatchObject({ width: 2048, height: 1365 });
  });

  it("never makes a side shorter than one pixel", async () => {
    const { tools, encodes } = fakeTools({ width: 10_000, height: 2 });
    await prepareImage(imageFile(), tools);
    expect(encodes[0]).toMatchObject({ width: 2048, height: 1 });
  });

  it("steps the quality down while the JPEG is over 4 MB", async () => {
    expect(MAX_UPLOAD_BYTES).toBe(4 * 1024 * 1024);
    expect(JPEG_QUALITIES).toEqual([0.9, 0.8, 0.7, 0.6]);
    const { tools, encodes } = fakeTools({
      width: 4000,
      height: 3000,
      bytesAt: (quality) => (quality > 0.75 ? MAX_UPLOAD_BYTES + 1 : MAX_UPLOAD_BYTES),
    });

    const result = await prepareImage(imageFile(), tools);

    expect(encodes.map((encode) => encode.quality)).toEqual([0.9, 0.8, 0.7]);
    // The size stays the same; only the quality changes.
    expect(new Set(encodes.map((encode) => `${encode.width}×${encode.height}`))).toEqual(
      new Set(["2048×1536"]),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.file.size).toBe(MAX_UPLOAD_BYTES);
    }
  });

  it("gives up with “tooLarge” when the JPEG is over 4 MB even at quality 0.6", async () => {
    const { tools, encodes, closed } = fakeTools({ bytesAt: () => MAX_UPLOAD_BYTES + 1 });

    const result = await prepareImage(imageFile(), tools);

    expect(encodes.map((encode) => encode.quality)).toEqual([0.9, 0.8, 0.7, 0.6]);
    expect(result).toEqual({ ok: false, problem: "tooLarge" });
    expect(closed).toHaveBeenCalledTimes(1);
  });

  it("turns away a file that is plainly not an image, without decoding it", async () => {
    for (const file of [
      imageFile("notes.pdf", "application/pdf"),
      imageFile("notes.txt", "text/plain"),
      imageFile("clip.mp4", "video/mp4"),
      // Not pictures of rooms, and never accepted by the server.
      imageFile("anim.gif", "image/gif"),
      imageFile("logo.svg", "image/svg+xml"),
    ]) {
      const { tools } = fakeTools();
      expect(await prepareImage(file, tools), file.name).toEqual({ ok: false, problem: "notImage" });
      expect(tools.bitmap, file.name).not.toHaveBeenCalled();
      expect(tools.element, file.name).not.toHaveBeenCalled();
      expect(tools.toJpeg, file.name).not.toHaveBeenCalled();
    }
  });

  it("tries a file without a declared type, and says “notImage” when it does not decode", async () => {
    const good = fakeTools();
    expect((await prepareImage(imageFile("photo", ""), good.tools)).ok).toBe(true);

    const bad = fakeTools({ bitmap: cannotDecode, element: cannotDecode });
    expect(await prepareImage(imageFile("photo", ""), bad.tools)).toEqual({
      ok: false,
      problem: "notImage",
    });
    expect(bad.tools.toJpeg).not.toHaveBeenCalled();
  });

  it("says “notImage” for a JPEG, PNG or WebP that does not decode", async () => {
    const { tools } = fakeTools({ bitmap: cannotDecode, element: cannotDecode });
    expect(await prepareImage(imageFile("broken.jpg", "image/jpeg"), tools)).toEqual({
      ok: false,
      problem: "notImage",
    });
  });

  it("says “heic” for a HEIC or HEIF photo the browser cannot decode", async () => {
    for (const file of [
      imageFile("IMG_0042.HEIC", "image/heic"),
      imageFile("IMG_0042.heif", "image/heif"),
      // Some systems give HEIC files no type at all.
      imageFile("IMG_0042.heic", ""),
      imageFile("IMG_0042.HEIF", ""),
    ]) {
      const { tools } = fakeTools({ bitmap: cannotDecode, element: cannotDecode });
      expect(await prepareImage(file, tools), file.name).toEqual({ ok: false, problem: "heic" });
      expect(tools.toJpeg, file.name).not.toHaveBeenCalled();
    }
  });

  it("prepares a HEIC photo like any other where the browser can decode it", async () => {
    const { tools } = fakeTools({ width: 4032, height: 3024 });

    const result = await prepareImage(imageFile("IMG_0042.HEIC", "image/heic"), tools);

    expect(result).toMatchObject({ ok: true, width: 2048, height: 1536 });
    if (result.ok) {
      expect(result.file.type).toBe("image/jpeg");
      expect(result.file.name).toBe("IMG_0042.jpg");
    }
  });

  it("falls back to an <img> element when createImageBitmap fails or is missing", async () => {
    const failing = fakeTools({ width: 4000, height: 3000, bitmap: vi.fn(cannotDecode) });
    expect(await prepareImage(imageFile(), failing.tools)).toMatchObject({ ok: true, width: 2048 });
    expect(failing.tools.bitmap).toHaveBeenCalledTimes(1);
    expect(failing.tools.element).toHaveBeenCalledTimes(1);

    const missing = fakeTools({ width: 4000, height: 3000, bitmap: null });
    expect(await prepareImage(imageFile(), missing.tools)).toMatchObject({ ok: true, width: 2048 });
    expect(missing.tools.element).toHaveBeenCalledTimes(1);
  });

  it("does not use the <img> element when createImageBitmap works", async () => {
    const { tools } = fakeTools();
    await prepareImage(imageFile(), tools);
    expect(tools.element).not.toHaveBeenCalled();
  });

  it("says “prepareFailed” when the canvas cannot make the JPEG, and never rejects", async () => {
    const empty = fakeTools();
    empty.tools.toJpeg = vi.fn(async () => null);
    expect(await prepareImage(imageFile(), empty.tools)).toEqual({ ok: false, problem: "prepareFailed" });
    expect(empty.closed).toHaveBeenCalledTimes(1);

    const throwing = fakeTools();
    throwing.tools.toJpeg = vi.fn(async () => {
      throw new Error("canvas area exceeds the maximum limit");
    });
    expect(await prepareImage(imageFile(), throwing.tools)).toEqual({
      ok: false,
      problem: "prepareFailed",
    });
  });

  it("releases the decoded picture when it is done", async () => {
    const { tools, closed } = fakeTools();
    await prepareImage(imageFile(), tools);
    expect(closed).toHaveBeenCalledTimes(1);
  });
});

describe("browserImageTools", () => {
  it("decodes with createImageBitmap, turned as the photo's EXIF orientation says", async () => {
    const close = vi.fn();
    const bitmap = { width: 3024, height: 4032, close };
    const createImageBitmap = vi.fn(async () => bitmap);
    vi.stubGlobal("createImageBitmap", createImageBitmap);
    const file = imageFile();

    const decoded = await browserImageTools().bitmap!(file);

    expect(createImageBitmap).toHaveBeenCalledExactlyOnceWith(file, { imageOrientation: "from-image" });
    expect(decoded).toMatchObject({ width: 3024, height: 4032, source: bitmap });
    decoded.close();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it("has no bitmap decoder in a browser without createImageBitmap", () => {
    vi.stubGlobal("createImageBitmap", undefined);
    expect(browserImageTools().bitmap).toBeNull();
  });

  it("decodes with an <img> element from an object URL, and frees the URL afterwards", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:photo");
    const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    FakeImage.reset();
    vi.stubGlobal("Image", FakeImage);
    const file = imageFile();

    const decoded = await browserImageTools().element(file);

    expect(URL.createObjectURL).toHaveBeenCalledExactlyOnceWith(file);
    expect(FakeImage.instances).toHaveLength(1);
    expect(FakeImage.instances[0].src).toBe("blob:photo");
    expect(decoded).toMatchObject({ width: 4032, height: 3024, source: FakeImage.instances[0] });
    expect(revoke).not.toHaveBeenCalled();
    decoded.close();
    expect(revoke).toHaveBeenCalledExactlyOnceWith("blob:photo");
  });

  it("rejects, and frees the object URL, when the <img> element cannot show the file", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:photo");
    const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    FakeImage.reset();
    FakeImage.decodes = false;
    vi.stubGlobal("Image", FakeImage);

    await expect(
      browserImageTools().element(imageFile("IMG_0042.heic", "image/heic")),
    ).rejects.toThrow();
    expect(revoke).toHaveBeenCalledExactlyOnceWith("blob:photo");
  });

  it("rejects when the <img> element loads a picture without a size", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:photo");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    FakeImage.reset();
    FakeImage.size = { width: 0, height: 0 };
    vi.stubGlobal("Image", FakeImage);

    await expect(browserImageTools().element(imageFile())).rejects.toThrow();
  });

  it("draws the picture on a white canvas of the wanted size and encodes it as JPEG", async () => {
    const context = { fillStyle: "", fillRect: vi.fn(), drawImage: vi.fn() };
    const canvases: HTMLCanvasElement[] = [];
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (
      this: HTMLCanvasElement,
    ) {
      canvases.push(this);
      return context as unknown as CanvasRenderingContext2D;
    } as unknown as typeof HTMLCanvasElement.prototype.getContext);
    const jpeg = new Blob([new Uint8Array(10)], { type: "image/jpeg" });
    const toBlob = vi
      .spyOn(HTMLCanvasElement.prototype, "toBlob")
      .mockImplementation((callback) => callback(jpeg));
    const source = {} as CanvasImageSource;

    const blob = await browserImageTools().toJpeg(
      { width: 4000, height: 3000, source, close: () => {} },
      2048,
      1536,
      0.8,
    );

    expect(blob).toBe(jpeg);
    expect(canvases[0].width).toBe(2048);
    expect(canvases[0].height).toBe(1536);
    // White behind a picture with transparency: JPEG has none.
    expect(context.fillStyle).toBe("#ffffff");
    expect(context.fillRect).toHaveBeenCalledWith(0, 0, 2048, 1536);
    expect(context.drawImage).toHaveBeenCalledWith(source, 0, 0, 2048, 1536);
    expect(toBlob).toHaveBeenCalledWith(expect.any(Function), "image/jpeg", 0.8);
  });

  it("gives null when the browser has no 2D canvas", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const blob = await browserImageTools().toJpeg(
      { width: 10, height: 10, source: {} as CanvasImageSource, close: () => {} },
      10,
      10,
      0.9,
    );
    expect(blob).toBeNull();
  });
});
