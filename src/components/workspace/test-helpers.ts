import { vi } from "vitest";
import { type AgentEvent, encodeAgentEvent } from "@/agent/events";

// Helpers shared by the workspace tests. Nothing here talks to a real service.

type ProgressListener = (event: { lengthComputable: boolean; loaded: number; total: number }) => void;

/** Stands in for XMLHttpRequest: records the request and lets a test answer it. */
export class FakeXhr {
  static instances: FakeXhr[] = [];
  static reset(): void {
    FakeXhr.instances = [];
  }
  static get last(): FakeXhr {
    const last = FakeXhr.instances.at(-1);
    if (!last) {
      throw new Error("no upload was started");
    }
    return last;
  }

  upload: { onprogress: ProgressListener | null } = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;
  status = 0;
  responseText = "";
  method = "";
  url = "";
  headers: Record<string, string> = {};
  body: FormData | null = null;
  aborted = false;

  open(method: string, url: string): void {
    this.method = method;
    this.url = url;
  }

  setRequestHeader(name: string, value: string): void {
    this.headers[name.toLowerCase()] = value;
  }

  send(body: FormData): void {
    this.body = body;
    FakeXhr.instances.push(this);
  }

  abort(): void {
    this.aborted = true;
    this.onabort?.();
  }

  /** The browser reports that `loaded` of `total` bytes have been sent. */
  progress(loaded: number, total: number): void {
    this.upload.onprogress?.({ lengthComputable: true, loaded, total });
  }

  /** The server answers. */
  respond(status: number, body: unknown): void {
    this.status = status;
    this.responseText = typeof body === "string" ? body : JSON.stringify(body);
    this.onload?.();
  }

  /** The request fails without an answer. */
  fail(): void {
    this.onerror?.();
  }
}

/** A stream of server-sent event frames that a test feeds by hand. */
export function controlledStream(): {
  response: Response;
  send(...events: AgentEvent[]): void;
  close(): void;
} {
  const encoder = new TextEncoder();
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
    },
  });
  return {
    response: new Response(body, {
      status: 200,
      headers: { "Content-Type": "text/event-stream; charset=utf-8" },
    }),
    send(...events) {
      for (const event of events) {
        controller.enqueue(encoder.encode(encodeAgentEvent(event)));
      }
    },
    close() {
      controller.close();
    },
  };
}

/** A finished stream holding the given events. */
export function streamResponse(events: AgentEvent[]): Response {
  const stream = controlledStream();
  stream.send(...events);
  stream.close();
  return stream.response;
}

export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function imageFile(name = "room.jpg", type = "image/jpeg", size = 2048): File {
  return new File([new Uint8Array(size)], name, { type });
}

/**
 * Stands in for the browser's <img> element, which in jsdom never loads
 * anything: it "loads" or fails as `FakeImage.decodes` says, a moment after
 * its `src` is set.
 */
export class FakeImage {
  static decodes = true;
  static size = { width: 4032, height: 3024 };
  static instances: FakeImage[] = [];
  static reset(): void {
    FakeImage.decodes = true;
    FakeImage.size = { width: 4032, height: 3024 };
    FakeImage.instances = [];
  }

  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  naturalWidth = 0;
  naturalHeight = 0;
  private address = "";

  constructor() {
    FakeImage.instances.push(this);
  }

  get src(): string {
    return this.address;
  }

  set src(value: string) {
    this.address = value;
    queueMicrotask(() => {
      if (FakeImage.decodes) {
        this.naturalWidth = FakeImage.size.width;
        this.naturalHeight = FakeImage.size.height;
        this.onload?.();
      } else {
        this.onerror?.();
      }
    });
  }
}

/**
 * Stands in for what jsdom lacks of the browser's image handling: decoding
 * (createImageBitmap and <img>) and the canvas. Every picture decodes to the
 * given size, or not at all, and every canvas encodes to the same JPEG, whose
 * size in bytes the test chooses. Undone by `vi.unstubAllGlobals()` and
 * `vi.restoreAllMocks()`.
 */
export function stubImageBrowser(
  options: {
    width?: number;
    height?: number;
    /** False for a browser that cannot decode the file, as most cannot decode HEIC. */
    decodes?: boolean;
    /** The size of the JPEG the canvas makes, whatever the quality. */
    jpegBytes?: number;
  } = {},
): {
  /** The JPEG every canvas makes. */
  jpeg: Blob;
  /** The size of the canvas at each encoding, with the quality asked for. */
  encodes: { width: number; height: number; type: string | undefined; quality: unknown }[];
  createImageBitmap: ReturnType<typeof vi.fn>;
} {
  const size = { width: options.width ?? 4000, height: options.height ?? 3000 };
  const decodes = options.decodes ?? true;
  const jpeg = new Blob([new Uint8Array(options.jpegBytes ?? 1234)], { type: "image/jpeg" });
  const encodes: { width: number; height: number; type: string | undefined; quality: unknown }[] = [];

  const createImageBitmap = vi.fn(async () => {
    if (!decodes) {
      throw new DOMException("The source image could not be decoded.", "InvalidStateError");
    }
    return { ...size, close() {} };
  });
  vi.stubGlobal("createImageBitmap", createImageBitmap);

  FakeImage.reset();
  FakeImage.decodes = decodes;
  FakeImage.size = size;
  vi.stubGlobal("Image", FakeImage);

  const context = { fillStyle: "", fillRect() {}, drawImage() {} };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation((() =>
    context) as unknown as typeof HTMLCanvasElement.prototype.getContext);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (
    this: HTMLCanvasElement,
    callback: BlobCallback,
    type?: string,
    quality?: unknown,
  ) {
    encodes.push({ width: this.width, height: this.height, type, quality });
    queueMicrotask(() => callback(jpeg));
  });

  return { jpeg, encodes, createImageBitmap };
}
