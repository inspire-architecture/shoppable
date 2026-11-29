// @vitest-environment node
import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it, vi } from "vitest";
import type { ModelEvent, ModelRequest } from "./loop";
import { createModelClient } from "./model";
import { toolDefinitions } from "./server-tools";
import { tool } from "./test-helpers";

// The adapter is tested against the SDK itself, with the network replaced by
// canned responses in the Messages API's streaming format.

const KEY = "sk-ant-test-0123456789";

type Frame = { type: string } & Record<string, unknown>;

function sse(frames: Frame[]): Response {
  const body = frames
    .map((frame) => `event: ${frame.type}\ndata: ${JSON.stringify(frame)}\n\n`)
    .join("");
  return new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
}

const messageStart: Frame = {
  type: "message_start",
  message: {
    id: "msg_1",
    type: "message",
    role: "assistant",
    model: "claude-sonnet-5-5",
    content: [],
    stop_reason: null,
    stop_sequence: null,
    usage: { input_tokens: 10, output_tokens: 1 },
  },
};

const textFrames: Frame[] = [
  { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
  { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "Sage green " } },
  { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "it is." } },
  { type: "content_block_stop", index: 0 },
];

const toolFrames: Frame[] = [
  {
    type: "content_block_start",
    index: 1,
    content_block: { type: "tool_use", id: "toolu_1", name: "render_room", input: {} },
  },
  {
    type: "content_block_delta",
    index: 1,
    delta: { type: "input_json_delta", partial_json: '{"instruction":"Paint the ' },
  },
  {
    type: "content_block_delta",
    index: 1,
    delta: { type: "input_json_delta", partial_json: 'walls sage green."}' },
  },
  { type: "content_block_stop", index: 1 },
];

function ending(stop_reason: string): Frame[] {
  return [
    {
      type: "message_delta",
      delta: { stop_reason, stop_sequence: null },
      usage: { output_tokens: 20 },
    },
    { type: "message_stop" },
  ];
}

const request: ModelRequest = {
  system: "You are the Wall Texture agent.",
  tools: toolDefinitions(tool("wall-texture")),
  messages: [{ role: "user", content: "Paint the walls sage green" }],
};

function client(responses: Array<() => Response>) {
  let calls = 0;
  const fetchFake = vi.fn<typeof fetch>(async () => {
    calls += 1;
    return responses[Math.min(calls, responses.length) - 1]();
  });
  return {
    fetchFake,
    model: createModelClient({ apiKey: KEY, model: "claude-sonnet-5-5", fetch: fetchFake }),
  };
}

async function collect(events: AsyncIterable<ModelEvent>): Promise<ModelEvent[]> {
  const all: ModelEvent[] = [];
  for await (const event of events) {
    all.push(event);
  }
  return all;
}

function sentBody(fetchFake: ReturnType<typeof client>["fetchFake"], call = 0) {
  const init = fetchFake.mock.calls[call][1];
  return JSON.parse(String(init?.body)) as Record<string, unknown>;
}

describe("createModelClient", () => {
  it("streams the text as it arrives, then the finished message with its tool call", async () => {
    const { model, fetchFake } = client([
      () => sse([messageStart, ...textFrames, ...toolFrames, ...ending("tool_use")]),
    ]);

    const events = await collect(model.stream(request));

    expect(events.slice(0, 2)).toEqual([
      { type: "text", text: "Sage green " },
      { type: "text", text: "it is." },
    ]);
    expect(events).toHaveLength(3);
    const last = events[2];
    expect(last.type).toBe("message");
    if (last.type === "message") {
      expect(last.message.stop_reason).toBe("tool_use");
      expect(last.message.content).toEqual([
        expect.objectContaining({ type: "text", text: "Sage green it is." }),
        expect.objectContaining({
          type: "tool_use",
          id: "toolu_1",
          name: "render_room",
          input: { instruction: "Paint the walls sage green." },
        }),
      ]);
    }
    expect(fetchFake).toHaveBeenCalledTimes(1);
  });

  it("sends a streamed Messages request with the model, the prompt, the tools and the conversation", async () => {
    const { model, fetchFake } = client([() => sse([messageStart, ...textFrames, ...ending("end_turn")])]);

    await collect(model.stream(request));

    const [url, init] = fetchFake.mock.calls[0];
    expect(new URL(String(url)).pathname).toBe("/v1/messages");
    expect(init?.method?.toUpperCase()).toBe("POST");
    // The key travels in a header, whichever one the SDK version uses.
    const headers = new Headers(init?.headers);
    expect([headers.get("x-api-key"), headers.get("authorization")]).toContainEqual(
      expect.stringContaining(KEY),
    );

    const body = sentBody(fetchFake);
    expect(body).toMatchObject({
      model: "claude-sonnet-5-5",
      stream: true,
      system: request.system,
      messages: request.messages,
      output_config: { effort: "medium" },
    });
    expect(body.max_tokens).toBeGreaterThanOrEqual(4000);
    expect(body.tools).toEqual([
      expect.objectContaining({ name: "render_room", eager_input_streaming: true }),
    ]);
    // Nothing that the default model rejects: no forced tool, no thinking
    // override, no sampling parameters.
    for (const field of ["tool_choice", "thinking", "temperature", "top_p", "top_k"]) {
      expect(body, field).not.toHaveProperty(field);
    }
  });

  it("throws an API error as it is, without asking again", async () => {
    const { model, fetchFake } = client([
      () =>
        Response.json(
          { type: "error", error: { type: "invalid_request_error", message: "bad request" } },
          { status: 400 },
        ),
    ]);

    await expect(collect(model.stream(request))).rejects.toBeInstanceOf(Anthropic.APIError);
    expect(fetchFake).toHaveBeenCalledTimes(1);
  });

  it("asks again when a turn breaks off before any text arrived", async () => {
    const { model, fetchFake } = client([
      // The connection drops after the first frame.
      () => sse([messageStart]),
      () => sse([messageStart, ...textFrames, ...ending("end_turn")]),
    ]);

    const events = await collect(model.stream(request));

    expect(events.map((event) => event.type)).toEqual(["text", "text", "message"]);
    expect(fetchFake).toHaveBeenCalledTimes(2);
    expect(sentBody(fetchFake, 1)).toEqual(sentBody(fetchFake, 0));
  });

  it("does not ask again once text has been shown, so nothing is said twice", async () => {
    const { model, fetchFake } = client([
      () => sse([messageStart, ...textFrames]),
      () => sse([messageStart, ...textFrames, ...ending("end_turn")]),
    ]);

    await expect(collect(model.stream(request))).rejects.toThrow();
    expect(fetchFake).toHaveBeenCalledTimes(1);
  });

  it("gives up after three attempts", async () => {
    const { model, fetchFake } = client([() => sse([messageStart])]);

    await expect(collect(model.stream(request))).rejects.toThrow();
    expect(fetchFake).toHaveBeenCalledTimes(3);
  });
});
