import { LIMIT_REASONS, type AgentEvent, type LimitReason, type RenderedItem } from "@/agent/events";
import { isDesignId } from "@/designs/types";

// Reads the agent endpoint's reply: a server-sent event stream whose frames
// are `data: <AgentEvent as JSON>` followed by a blank line.

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isItem(value: unknown): value is RenderedItem {
  return (
    isRecord(value) &&
    typeof value.productId === "string" &&
    typeof value.name === "string" &&
    typeof value.price === "number" &&
    Number.isFinite(value.price) &&
    typeof value.quantity === "number" &&
    Number.isFinite(value.quantity) &&
    typeof value.illustrative === "boolean"
  );
}

/** The event a parsed frame holds, or null when it is not one the workspace knows. */
export function parseAgentEvent(value: unknown): AgentEvent | null {
  if (!isRecord(value)) {
    return null;
  }
  switch (value.type) {
    case "text":
      return typeof value.text === "string" ? { type: "text", text: value.text } : null;
    case "status":
    case "error":
      return typeof value.message === "string"
        ? { type: value.type, message: value.message }
        : null;
    case "render": {
      const { imageUrl, items, total, currency } = value;
      if (
        typeof imageUrl !== "string" ||
        !Array.isArray(items) ||
        !items.every(isItem) ||
        typeof total !== "number" ||
        !Number.isFinite(total) ||
        (currency !== "GBP" && currency !== "EUR")
      ) {
        return null;
      }
      const { designId } = value;
      return {
        type: "render",
        imageUrl,
        items,
        total,
        currency,
        ...(typeof designId === "string" && isDesignId(designId) ? { designId } : {}),
      };
    }
    case "limit": {
      const { reason, message } = value;
      return (LIMIT_REASONS as readonly unknown[]).includes(reason) && typeof message === "string"
        ? { type: "limit", reason: reason as LimitReason, message }
        : null;
    }
    case "done":
      return { type: "done" };
    default:
      return null;
  }
}

/** The event of one frame: its `data:` lines, joined, as JSON. */
function parseFrame(frame: string): AgentEvent | null {
  const data = frame
    .split("\n")
    .filter((line) => line.startsWith("data:"))
    .map((line) => line.slice(5).replace(/^ /, ""))
    .join("\n");
  if (data === "") {
    return null;
  }
  try {
    return parseAgentEvent(JSON.parse(data));
  } catch {
    return null;
  }
}

/**
 * The events of a reply, in order, as they arrive. Frames may arrive in any
 * number of pieces. A frame that is not understood is skipped; a frame that
 * is cut off when the stream ends is dropped, so a reply that was interrupted
 * ends without a `done` event. Aborting `signal` ends the reading the same way.
 */
export async function* readAgentEvents(
  body: ReadableStream<Uint8Array>,
  signal?: AbortSignal,
): AsyncGenerator<AgentEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  // Aborting ends the reading at once, whatever the stream itself does.
  const stop = () => void reader.cancel().catch(() => {});
  if (signal?.aborted) {
    stop();
  } else {
    signal?.addEventListener("abort", stop, { once: true });
  }
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        return;
      }
      buffer = (buffer + decoder.decode(value, { stream: true })).replaceAll("\r\n", "\n");
      let end = buffer.indexOf("\n\n");
      while (end !== -1) {
        const event = parseFrame(buffer.slice(0, end));
        buffer = buffer.slice(end + 2);
        if (event !== null) {
          yield event;
        }
        end = buffer.indexOf("\n\n");
      }
    }
  } finally {
    signal?.removeEventListener("abort", stop);
    // Stops the request when the reader of the events goes away early.
    await reader.cancel().catch(() => {});
  }
}
