// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { readImageSize } from "./image-size";

function bytes(...parts: Array<number[] | Uint8Array | string>): Uint8Array {
  const chunks = parts.map((part) =>
    typeof part === "string" ? new TextEncoder().encode(part) : Uint8Array.from(part),
  );
  const out = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

const u16 = (n: number) => [(n >> 8) & 0xff, n & 0xff];
const u32 = (n: number) => [(n >>> 24) & 0xff, (n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
const u16le = (n: number) => [n & 0xff, (n >> 8) & 0xff];
const u24le = (n: number) => [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff];
const u32le = (n: number) => [...u16le(n & 0xffff), ...u16le((n >>> 16) & 0xffff)];

/** A JPEG header: optional Exif orientation, then a frame of the stored size. */
function jpeg(width: number, height: number, orientation?: number, marker = 0xc0): Uint8Array {
  const exif =
    orientation === undefined
      ? []
      : (() => {
          const tiff = [
            ...[0x4d, 0x4d, 0x00, 0x2a], // big-endian TIFF
            ...u32(8), // offset of the first directory
            ...u16(1), // one entry
            ...u16(0x0112), // Orientation
            ...u16(3), // SHORT
            ...u32(1),
            ...u16(orientation),
            ...u16(0),
            ...u32(0), // no next directory
          ];
          const payload = [...new TextEncoder().encode("Exif"), 0, 0, ...tiff];
          return [0xff, 0xe1, ...u16(payload.length + 2), ...payload];
        })();
  const frame = [0xff, marker, ...u16(11), 8, ...u16(height), ...u16(width), 1, 1, 0x11, 0];
  return bytes([0xff, 0xd8], exif, [0xff, 0xdb, ...u16(4), 0, 0], frame, [0xff, 0xd9]);
}

function png(width: number, height: number): Uint8Array {
  return bytes(
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    u32(13),
    "IHDR",
    u32(width),
    u32(height),
    [8, 2, 0, 0, 0],
    u32(0),
  );
}

function webp(chunk: "VP8X" | "VP8L" | "VP8 ", width: number, height: number): Uint8Array {
  let payload: number[];
  if (chunk === "VP8X") {
    payload = [0, 0, 0, 0, ...u24le(width - 1), ...u24le(height - 1)];
  } else if (chunk === "VP8L") {
    const packed = ((width - 1) | ((height - 1) << 14)) >>> 0;
    payload = [0x2f, ...u32le(packed)];
  } else {
    payload = [0, 0, 0, 0x9d, 0x01, 0x2a, ...u16le(width), ...u16le(height)];
  }
  return bytes("RIFF", u32le(payload.length + 12), "WEBP", chunk, u32le(payload.length), payload);
}

describe("readImageSize", () => {
  it("reads a real JPEG file", () => {
    const file = readFileSync(
      path.join(process.cwd(), "public/designs/box-room-home-office/before.jpg"),
    );
    expect(readImageSize(new Uint8Array(file))).toEqual({
      type: "image/jpeg",
      width: 1024,
      height: 768,
    });
  });

  it("reads baseline and progressive JPEG frames", () => {
    expect(readImageSize(jpeg(4032, 3024))).toEqual({
      type: "image/jpeg",
      width: 4032,
      height: 3024,
    });
    expect(readImageSize(jpeg(800, 600, undefined, 0xc2))).toMatchObject({
      width: 800,
      height: 600,
    });
  });

  it("swaps width and height when the Exif orientation turns the picture on its side", () => {
    // A phone held upright stores a landscape frame and says "rotate it".
    for (const orientation of [5, 6, 7, 8]) {
      expect(readImageSize(jpeg(4032, 3024, orientation)), String(orientation)).toMatchObject({
        width: 3024,
        height: 4032,
      });
    }
    for (const orientation of [1, 2, 3, 4]) {
      expect(readImageSize(jpeg(4032, 3024, orientation)), String(orientation)).toMatchObject({
        width: 4032,
        height: 3024,
      });
    }
  });

  it("reads a PNG", () => {
    expect(readImageSize(png(1920, 1080))).toEqual({
      type: "image/png",
      width: 1920,
      height: 1080,
    });
  });

  it("reads the three kinds of WebP", () => {
    for (const chunk of ["VP8X", "VP8L", "VP8 "] as const) {
      expect(readImageSize(webp(chunk, 1600, 1200)), chunk).toEqual({
        type: "image/webp",
        width: 1600,
        height: 1200,
      });
    }
  });

  it("returns null for anything that is not one of these images", () => {
    const notImages = [
      new Uint8Array(),
      bytes("hello, this is a text file, not a picture at all"),
      bytes("%PDF-1.7 ..."),
      bytes("GIF89a", [1, 0, 1, 0]),
      bytes("<svg xmlns='http://www.w3.org/2000/svg'/>"),
      // Truncated headers
      jpeg(100, 100).slice(0, 12),
      png(100, 100).slice(0, 20),
      webp("VP8X", 100, 100).slice(0, 20),
      // A JPEG start with no frame in it
      bytes([0xff, 0xd8, 0xff, 0xd9]),
    ];
    for (const data of notImages) {
      expect(readImageSize(data), new TextDecoder().decode(data.slice(0, 12))).toBeNull();
    }
  });

  it("returns null for an image with a side of 0", () => {
    expect(readImageSize(png(0, 100))).toBeNull();
    expect(readImageSize(jpeg(100, 0))).toBeNull();
  });
});
