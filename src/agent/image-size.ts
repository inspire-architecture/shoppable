export type ImageInfo = {
  type: "image/jpeg" | "image/png" | "image/webp";
  /** Size in pixels as the picture is displayed, after any Exif rotation. */
  width: number;
  height: number;
};

// Reads the kind and size of an image from its first bytes, without decoding
// it. An upload is accepted as an image only if this recognises it, whatever
// its name or declared type says.

function ascii(data: Uint8Array, start: number, length: number): string {
  return String.fromCharCode(...data.subarray(start, start + length));
}

function info(type: ImageInfo["type"], width: number, height: number): ImageInfo | null {
  return width > 0 && height > 0 ? { type, width, height } : null;
}

function readPng(data: Uint8Array, view: DataView): ImageInfo | null {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (data.length < 24 || signature.some((byte, index) => data[index] !== byte)) {
    return null;
  }
  if (ascii(data, 12, 4) !== "IHDR") {
    return null;
  }
  return info("image/png", view.getUint32(16), view.getUint32(20));
}

function readWebp(data: Uint8Array, view: DataView): ImageInfo | null {
  if (data.length < 16 || ascii(data, 0, 4) !== "RIFF" || ascii(data, 8, 4) !== "WEBP") {
    return null;
  }
  const chunk = ascii(data, 12, 4);
  // The size sits at a different place in each kind of WebP.
  const needed = chunk === "VP8L" ? 25 : 30;
  if (data.length < needed) {
    return null;
  }
  if (chunk === "VP8X") {
    const width = 1 + (data[24] | (data[25] << 8) | (data[26] << 16));
    const height = 1 + (data[27] | (data[28] << 8) | (data[29] << 16));
    return info("image/webp", width, height);
  }
  if (chunk === "VP8L" && data[20] === 0x2f) {
    const packed = view.getUint32(21, true);
    return info("image/webp", 1 + (packed & 0x3fff), 1 + ((packed >>> 14) & 0x3fff));
  }
  if (chunk === "VP8 " && data[23] === 0x9d && data[24] === 0x01 && data[25] === 0x2a) {
    return info(
      "image/webp",
      view.getUint16(26, true) & 0x3fff,
      view.getUint16(28, true) & 0x3fff,
    );
  }
  return null;
}

/** The Exif orientation (1 to 8) in an APP1 segment, or null when it has none. */
function exifOrientation(view: DataView, start: number, length: number): number | null {
  const end = start + length;
  // "Exif\0\0", then a TIFF header.
  if (length < 14 || view.getUint32(start) !== 0x45786966 || view.getUint16(start + 4) !== 0) {
    return null;
  }
  const tiff = start + 6;
  const order = view.getUint16(tiff);
  if (order !== 0x4949 && order !== 0x4d4d) {
    return null;
  }
  const little = order === 0x4949;
  const directory = tiff + view.getUint32(tiff + 4, little);
  if (directory + 2 > end) {
    return null;
  }
  const entries = view.getUint16(directory, little);
  for (let index = 0; index < entries; index += 1) {
    const entry = directory + 2 + index * 12;
    if (entry + 12 > end) {
      return null;
    }
    if (view.getUint16(entry, little) === 0x0112) {
      const value = view.getUint16(entry + 8, little);
      return value >= 1 && value <= 8 ? value : null;
    }
  }
  return null;
}

function readJpeg(data: Uint8Array, view: DataView): ImageInfo | null {
  if (data.length < 4 || data[0] !== 0xff || data[1] !== 0xd8) {
    return null;
  }
  let orientation = 1;
  let offset = 2;
  while (offset + 4 <= data.length) {
    if (data[offset] !== 0xff) {
      return null;
    }
    const marker = data[offset + 1];
    if (marker === 0xff) {
      // Padding before a marker.
      offset += 1;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) {
      // End of image or start of the scan: no frame header came before it.
      return null;
    }
    const length = view.getUint16(offset + 2);
    if (length < 2 || offset + 2 + length > data.length) {
      return null;
    }
    if (marker === 0xe1) {
      orientation = exifOrientation(view, offset + 4, length - 2) ?? orientation;
    }
    // Start-of-frame markers, except DHT (C4), JPG (C8) and DAC (CC).
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame) {
      if (length < 7) {
        return null;
      }
      const height = view.getUint16(offset + 5);
      const width = view.getUint16(offset + 7);
      // Orientations 5 to 8 turn the picture a quarter turn.
      return orientation >= 5
        ? info("image/jpeg", height, width)
        : info("image/jpeg", width, height);
    }
    offset += 2 + length;
  }
  return null;
}

/** The kind and size of a JPEG, PNG or WebP image, or null for anything else. */
export function readImageSize(data: Uint8Array): ImageInfo | null {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  try {
    return readJpeg(data, view) ?? readPng(data, view) ?? readWebp(data, view);
  } catch {
    // A read past the end of a damaged file.
    return null;
  }
}
