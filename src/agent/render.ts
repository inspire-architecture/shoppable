import "server-only";
import { createFalClient } from "@fal-ai/client";

/** Produces the edited picture of a room. Tests inject a fake. */
export type RenderFn = (input: {
  /** The user's photo of the room: the picture that is edited. */
  photoUrl: string;
  /** Further pictures the instruction refers to, in order: a reference, then packshots. */
  referenceUrls: string[];
  instruction: string;
  /** The size of the photo. The picture keeps this aspect ratio. */
  aspect: { width: number; height: number };
}) => Promise<{ imageUrl: string }>;

/** The one method of the fal client that rendering uses. Tests inject a fake. */
export type RenderClient = {
  subscribe(
    endpointId: string,
    options: { input: Record<string, unknown>; abortSignal?: AbortSignal; timeout?: number },
  ): Promise<{ data: unknown }>;
};

/** Seedream 5.5 Edit on fal, the model chosen in the stage 0 pilot. */
export const RENDER_ENDPOINT = "bytedance/seedream/v5.5/edit";

// Limits of the Seedream edit endpoints on fal: the total number of pixels and
// the aspect ratio of `image_size`.
const MIN_PIXELS = 921_600;
const MAX_PIXELS = 4_624_220;
const MAX_RATIO = 16;
const LONG_SIDE = 2048;
const STEP = 8;
const FALLBACK_RATIO = 4 / 3;

/** A render that takes longer than this is given up on. */
const RENDER_TIMEOUT_MS = 180_000;

/**
 * The output size for a photo of the given size: the same aspect ratio, 2048
 * pixels on the long side, inside the endpoint's limits.
 */
export function imageSizeForAspect(aspect: { width: number; height: number }): {
  width: number;
  height: number;
} {
  const usable =
    Number.isFinite(aspect.width) &&
    Number.isFinite(aspect.height) &&
    aspect.width > 0 &&
    aspect.height > 0;
  const ratio = usable
    ? Math.min(MAX_RATIO, Math.max(1 / MAX_RATIO, aspect.width / aspect.height))
    : FALLBACK_RATIO;

  const round = (value: number) => Math.max(STEP, Math.round(value / STEP) * STEP);
  let width = ratio >= 1 ? LONG_SIDE : round(LONG_SIDE * ratio);
  let height = ratio >= 1 ? round(LONG_SIDE / ratio) : LONG_SIDE;

  if (width * height < MIN_PIXELS) {
    // A long, narrow picture: enlarge it until it has enough pixels.
    const up = (value: number) => Math.ceil(value / STEP) * STEP;
    width = up(Math.sqrt(MIN_PIXELS * ratio));
    height = up(Math.sqrt(MIN_PIXELS / ratio));
  }
  if (width * height > MAX_PIXELS) {
    const scale = Math.sqrt(MAX_PIXELS / (width * height));
    width = Math.floor((width * scale) / STEP) * STEP;
    height = Math.floor((height * scale) / STEP) * STEP;
  }
  return { width, height };
}

function firstImageUrl(data: unknown): string | null {
  if (typeof data !== "object" || data === null || !("images" in data)) {
    return null;
  }
  const images = data.images;
  if (!Array.isArray(images) || images.length === 0) {
    return null;
  }
  const first: unknown = images[0];
  if (typeof first !== "object" || first === null || !("url" in first)) {
    return null;
  }
  return typeof first.url === "string" && first.url !== "" ? first.url : null;
}

/** Edits the room photo with Seedream on fal and returns the picture's URL. */
export async function renderRoom(
  client: RenderClient,
  input: Parameters<RenderFn>[0],
  signal?: AbortSignal,
): Promise<{ imageUrl: string }> {
  const result = await client.subscribe(RENDER_ENDPOINT, {
    input: {
      prompt: input.instruction,
      // The photo comes first; the instruction refers to the pictures by position.
      image_urls: [input.photoUrl, ...input.referenceUrls],
      image_size: imageSizeForAspect(input.aspect),
      output_format: "jpeg",
    },
    abortSignal: signal,
    timeout: RENDER_TIMEOUT_MS,
  });

  const imageUrl = firstImageUrl(result.data);
  if (imageUrl === null) {
    throw new Error("The render returned no image");
  }
  if (!imageUrl.startsWith("https://")) {
    throw new Error("The render returned an image that is not an https URL");
  }
  return { imageUrl };
}

export function createRenderFn(options: { falKey: string; signal?: AbortSignal }): RenderFn {
  const client = createFalClient({ credentials: options.falKey });
  return (input) => renderRoom(client, input, options.signal);
}
