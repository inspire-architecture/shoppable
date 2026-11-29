import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import type { ModelClient } from "./loop";

/**
 * A cap on one model turn, thinking included. Replies are a few sentences and
 * tool inputs are short, so this is far more than a turn needs.
 */
const MAX_TOKENS = 16_000;

/** How often a turn is asked for again when it failed before any text arrived. */
const MAX_REISSUES = 2;

/**
 * The model behind the agents: the Anthropic Messages API, streamed. This is
 * the only module that talks to it; the loop sees the `ModelClient` interface.
 */
export function createModelClient(options: {
  apiKey: string;
  model: string;
  signal?: AbortSignal;
  /** Replaces the network in tests. */
  fetch?: typeof fetch;
}): ModelClient {
  const client = new Anthropic({ apiKey: options.apiKey, fetch: options.fetch });

  return {
    async *stream(request) {
      for (let attempt = 0; ; attempt += 1) {
        let streamed = false;
        try {
          const stream = client.messages.stream(
            {
              model: options.model,
              max_tokens: MAX_TOKENS,
              system: request.system,
              tools: request.tools,
              messages: request.messages,
              // A short chat with a couple of tool calls per turn.
              output_config: { effort: "medium" },
            },
            { signal: options.signal },
          );
          for await (const event of stream) {
            if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
              streamed = true;
              yield { type: "text", text: event.delta.text };
            }
          }
          yield { type: "message", message: await stream.finalMessage() };
          return;
        } catch (error) {
          // The tools stream their input as it is written, so a turn can end
          // with input the SDK cannot parse, and a connection can drop
          // mid-stream. Neither is an API error. Such a turn is asked for
          // again, unless part of it has already been shown to the user.
          if (error instanceof Anthropic.APIError || streamed || attempt >= MAX_REISSUES) {
            throw error;
          }
        }
      }
    },
  };
}
