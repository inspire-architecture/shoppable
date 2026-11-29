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
