import type Anthropic from "@anthropic-ai/sdk";
import { demoCatalog } from "@/catalog/demo";
import type { Catalog } from "@/catalog/types";
import { getTool } from "@/tools/registry";
import type { ToolDefinition, ToolSettings } from "@/tools/types";
import type { AgentEvent, Attachments } from "./events";
import type { ModelClient, ModelReply, ModelRequest } from "./loop";
import type { StoreProductImage } from "./product-images";
import type { RenderFn } from "./render";

// Helpers shared by the agent tests. Nothing here talks to a real service.

export const PHOTO_URL = "https://files.example/room.jpg";
export const REFERENCE_URL = "https://files.example/reference.jpg";
export const RENDER_URL = "https://files.example/render.jpg";
/** Where the fake product image store says it put a catalogue picture. */
export const STORED_PRODUCTS_URL = "https://storage.example/products";

export function tool(slug: string): ToolDefinition {
  const found = getTool(slug);
  if (!found) {
    throw new Error(`no tool ${slug}`);
  }
  return found;
}

export function settings(patch: Partial<ToolSettings> = {}): ToolSettings {
  return {
    market: "GB",
    roomType: null,
    style: null,
    budget: { max: null },
    requirements: "",
    ...patch,
  };
}

export function withPhoto(patch: Partial<Attachments> = {}): Attachments {
  return {
    photoUrl: PHOTO_URL,
    photoSize: { width: 4032, height: 3024 },
    referenceUrl: null,
    ...patch,
  };
}

export const noPhoto: Attachments = {
  photoUrl: null,
  photoSize: null,
  referenceUrl: null,
};

export function text(value: string): Anthropic.TextBlock {
  return { type: "text", text: value, citations: null };
}

let toolUseCount = 0;

export function toolUse(name: string, input: unknown): Anthropic.ToolUseBlock {
  toolUseCount += 1;
  return {
    type: "tool_use",
    id: `toolu_${toolUseCount}`,
    name,
    input,
    caller: { type: "direct" },
  };
}

export function reply(
  content: ModelReply["content"],
  stop_reason?: ModelReply["stop_reason"],
): ModelReply {
  const usesTool = content.some((block) => block.type === "tool_use");
  return { content, stop_reason: stop_reason ?? (usesTool ? "tool_use" : "end_turn") };
}

/**
 * A model that plays back the given replies, one per request. The last reply
 * repeats when the loop asks for more. An Error in the list is thrown.
 */
export function fakeModel(replies: Array<ModelReply | Error>): {
  model: ModelClient;
  requests: ModelRequest[];
} {
  const requests: ModelRequest[] = [];
  const model: ModelClient = {
    async *stream(request) {
      // The loop appends to its message list; keep what was sent this time.
      requests.push(structuredClone(request));
      const next = replies[Math.min(requests.length, replies.length) - 1];
      if (next instanceof Error) {
        throw next;
      }
      for (const block of next.content) {
        if (block.type === "text") {
          yield { type: "text", text: block.text };
        }
      }
      yield { type: "message", message: next };
    },
  };
  return { model, requests };
}

export function fakeRender(result: { imageUrl: string } | Error = { imageUrl: RENDER_URL }): {
  render: RenderFn;
  calls: Parameters<RenderFn>[0][];
} {
  const calls: Parameters<RenderFn>[0][] = [];
  const render: RenderFn = async (input) => {
    calls.push(input);
    if (result instanceof Error) {
      throw result;
    }
    return result;
  };
  return { render, calls };
}

/**
 * A product image store that uploads nothing: it answers with a storage URL
 * made from the picture's path and records what it was asked to store.
 */
export function fakeProductImageStore(result?: Error): {
  storeProductImage: StoreProductImage;
  stored: string[];
} {
  const stored: string[] = [];
  const storeProductImage: StoreProductImage = async (imagePath) => {
    stored.push(imagePath);
    if (result instanceof Error) {
      throw result;
    }
    return `${STORED_PRODUCTS_URL}${imagePath}`;
  };
  return { storeProductImage, stored };
}

/** The demo catalogue, recording every search. */
export function spyCatalog(): { catalog: Catalog; searches: Parameters<Catalog["search"]>[0][] } {
  const searches: Parameters<Catalog["search"]>[0][] = [];
  return {
    searches,
    catalog: {
      search(q) {
        searches.push(q);
        return demoCatalog.search(q);
      },
      get: (id) => demoCatalog.get(id),
    },
  };
}

export async function collect(events: AsyncIterable<AgentEvent>): Promise<AgentEvent[]> {
  const all: AgentEvent[] = [];
  for await (const event of events) {
    all.push(event);
  }
  return all;
}

/** The tool results the loop sent back to the model in one request. */
export function toolResults(request: ModelRequest): Anthropic.ToolResultBlockParam[] {
  const last = request.messages[request.messages.length - 1];
  if (last.role !== "user" || typeof last.content === "string") {
    return [];
  }
  return last.content.filter((block) => block.type === "tool_result");
}
