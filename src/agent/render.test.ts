// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { RENDER_ENDPOINT, imageSizeForAspect, renderRoom } from "./render";

const MIN_PIXELS = 921_600;
const MAX_PIXELS = 4_624_220;

function fakeFal(data: unknown) {
  const subscribe = vi.fn(async () => ({ data, requestId: "req_1" }));
  return { client: { subscribe }, subscribe };
}

const input = {
  photoUrl: "https://files.example/room.jpg",
  referenceUrls: ["https://site.example/catalog-demo/a.jpg", "https://site.example/catalog-demo/b.jpg"],
  instruction: "Replace the sofa.",
  aspect: { width: 4032, height: 3024 },
};

describe("renderRoom", () => {
  it("calls the Seedream edit endpoint with the photo first, the size from the aspect and JPEG output", async () => {
    const { client, subscribe } = fakeFal({
      images: [{ url: "https://files.example/out.jpg", width: 2048, height: 1536 }],
    });

    const result = await renderRoom(client, input);

    expect(RENDER_ENDPOINT).toBe("bytedance/seedream/v5.5/edit");
    expect(subscribe).toHaveBeenCalledTimes(1);
    expect(subscribe).toHaveBeenCalledWith(
      "bytedance/seedream/v5.5/edit",
      expect.objectContaining({
        input: {
          prompt: "Replace the sofa.",
          image_urls: [
            "https://files.example/room.jpg",
            "https://site.example/catalog-demo/a.jpg",
            "https://site.example/catalog-demo/b.jpg",
          ],
          image_size: { width: 2048, height: 1536 },
          output_format: "jpeg",
        },
      }),
    );
    expect(result).toEqual({ imageUrl: "https://files.example/out.jpg" });
  });

  it("passes the abort signal on, so a closed chat stops waiting", async () => {
    const { client, subscribe } = fakeFal({ images: [{ url: "https://files.example/out.jpg" }] });
    const controller = new AbortController();
    await renderRoom(client, input, controller.signal);
    expect(subscribe.mock.calls[0]).toEqual([
      RENDER_ENDPOINT,
      expect.objectContaining({ abortSignal: controller.signal }),
    ]);
  });

  it("throws when the result has no image, rather than returning an empty picture", async () => {
    for (const data of [{ images: [] }, {}, null, { images: [{ url: "" }] }, { images: [{}] }]) {
      const { client } = fakeFal(data);
      await expect(renderRoom(client, input), JSON.stringify(data)).rejects.toThrow(
        /no image/i,
      );
    }
  });

  it("throws when the image is not an https URL", async () => {
    const { client } = fakeFal({ images: [{ url: "data:image/jpeg;base64,AAAA" }] });
    await expect(renderRoom(client, input)).rejects.toThrow();
  });
});

describe("imageSizeForAspect", () => {
  it("keeps the photo's aspect ratio, 2048 pixels on the long side", () => {
    expect(imageSizeForAspect({ width: 4032, height: 3024 })).toEqual({ width: 2048, height: 1536 });
    expect(imageSizeForAspect({ width: 3024, height: 4032 })).toEqual({ width: 1536, height: 2048 });
    expect(imageSizeForAspect({ width: 1920, height: 1080 })).toEqual({ width: 2048, height: 1152 });
    expect(imageSizeForAspect({ width: 1000, height: 1000 })).toEqual({ width: 2048, height: 2048 });
    expect(imageSizeForAspect({ width: 640, height: 480 })).toEqual({ width: 2048, height: 1536 });
  });

  it("stays inside the endpoint's pixel limits for any photo", () => {
    const shapes = [
      [4032, 3024],
      [3024, 4032],
      [1, 1],
      [1179, 2556],
      [6000, 1000],
      [1000, 6000],
      [16000, 1000],
      [1000, 16000],
      [1000, 999],
      [1365, 1024],
      [7, 3],
    ];
    for (const [width, height] of shapes) {
      const size = imageSizeForAspect({ width, height });
      const label = `${width}x${height} -> ${size.width}x${size.height}`;
      expect(size.width * size.height, label).toBeGreaterThanOrEqual(MIN_PIXELS);
      expect(size.width * size.height, label).toBeLessThanOrEqual(MAX_PIXELS);
      expect(size.width % 8, label).toBe(0);
      expect(size.height % 8, label).toBe(0);
      // The ratio survives rounding to within a few per cent.
      const wanted = Math.min(16, Math.max(1 / 16, width / height));
      expect(Math.abs(size.width / size.height / wanted - 1), label).toBeLessThan(0.03);
    }
  });

  it("clamps a panorama to the widest ratio the endpoint accepts", () => {
    const size = imageSizeForAspect({ width: 40000, height: 1000 });
    expect(size.width / size.height).toBeLessThanOrEqual(16);
    expect(size.width * size.height).toBeGreaterThanOrEqual(MIN_PIXELS);
  });

  it("falls back to 4:3 when the aspect is not usable", () => {
    for (const aspect of [
      { width: 0, height: 100 },
      { width: 100, height: 0 },
      { width: -4, height: 3 },
      { width: Number.NaN, height: 3 },
      { width: Number.POSITIVE_INFINITY, height: 3 },
    ]) {
      expect(imageSizeForAspect(aspect)).toEqual({ width: 2048, height: 1536 });
    }
  });
});
