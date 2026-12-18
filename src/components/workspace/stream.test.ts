import { describe, expect, it } from "vitest";
import type { AgentEvent } from "@/agent/events";
import { encodeAgentEvent } from "@/agent/events";
import { parseAgentEvent, readAgentEvents } from "./stream";

function streamOf(chunks: (string | Uint8Array)[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(typeof chunk === "string" ? encoder.encode(chunk) : chunk);
      }
      controller.close();
    },
  });
}

async function collect(stream: ReadableStream<Uint8Array>): Promise<AgentEvent[]> {
  const events: AgentEvent[] = [];
  for await (const event of readAgentEvents(stream)) {
    events.push(event);
  }
  return events;
}

const render: AgentEvent = {
  type: "render",
  imageUrl: "https://v3.fal.media/files/render.jpg",
  items: [
    { productId: "navy-velvet-sofa-gb", name: "Navy velvet sofa", price: 899, quantity: 1, illustrative: true },
  ],
  total: 899,
  currency: "GBP",
};

describe("readAgentEvents", () => {
  it("reads the frames the server writes, in order", async () => {
    const events: AgentEvent[] = [
      { type: "text", text: "Here " },
      { type: "text", text: "you go." },
      { type: "status", message: "Rendering the room" },
      render,
      { type: "error", message: "It failed." },
      { type: "done" },
    ];

    expect(await collect(streamOf(events.map(encodeAgentEvent)))).toEqual(events);
  });

  it("puts together frames that arrive split at any byte, including inside a character", async () => {
    const events: AgentEvent[] = [
      { type: "text", text: "Größe: 2 m × 3 m — schön\n\nzweiter Absatz" },
      { type: "done" },
    ];
    const bytes = new TextEncoder().encode(events.map(encodeAgentEvent).join(""));

    for (let size = 1; size <= 7; size += 1) {
      const chunks: Uint8Array[] = [];
      for (let at = 0; at < bytes.length; at += size) {
        chunks.push(bytes.slice(at, at + size));
      }
      expect(await collect(streamOf(chunks)), `chunks of ${size}`).toEqual(events);
    }
  });

  it("reads several frames that arrive in one chunk", async () => {
    const chunk = encodeAgentEvent({ type: "text", text: "a" }) + encodeAgentEvent({ type: "done" });

    expect(await collect(streamOf([chunk]))).toEqual([{ type: "text", text: "a" }, { type: "done" }]);
  });

  it("skips comments, other fields and frames it does not understand", async () => {
    const chunks = [
      ": keep-alive\n\n",
      "event: ping\ndata: {\"type\":\"text\",\"text\":\"ok\"}\n\n",
      "data: not json\n\n",
      "data: {\"type\":\"unknown\"}\n\n",
      "data: {\"type\":\"text\"}\n\n",
      "data: {\"type\":\"done\"}\n\n",
    ];

    expect(await collect(streamOf(chunks))).toEqual([{ type: "text", text: "ok" }, { type: "done" }]);
  });

  it("accepts CRLF line ends", async () => {
    expect(await collect(streamOf(['data: {"type":"done"}\r\n\r\n']))).toEqual([{ type: "done" }]);
  });

  it("ends without a done event when the stream is cut off", async () => {
    const whole = encodeAgentEvent({ type: "text", text: "Half" });
    const cut = encodeAgentEvent({ type: "done" }).slice(0, 9);

    expect(await collect(streamOf([whole, cut]))).toEqual([{ type: "text", text: "Half" }]);
  });
});

describe("readAgentEvents with a signal", () => {
  it("stops reading when the signal is aborted, even if the stream stays open", async () => {
    const controller = new AbortController();
    let cancelled = false;
    const open = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(new TextEncoder().encode(encodeAgentEvent({ type: "text", text: "Half" })));
      },
      cancel() {
        cancelled = true;
      },
    });

    const events: AgentEvent[] = [];
    for await (const event of readAgentEvents(open, controller.signal)) {
      events.push(event);
      controller.abort();
    }

    expect(events).toEqual([{ type: "text", text: "Half" }]);
    expect(cancelled).toBe(true);
  });
});

describe("parseAgentEvent", () => {
  it("accepts each kind of event", () => {
    expect(parseAgentEvent({ type: "text", text: "x" })).toEqual({ type: "text", text: "x" });
    expect(parseAgentEvent({ type: "status", message: "x" })).toEqual({ type: "status", message: "x" });
    expect(parseAgentEvent({ type: "error", message: "x" })).toEqual({ type: "error", message: "x" });
    expect(parseAgentEvent({ type: "done" })).toEqual({ type: "done" });
    expect(parseAgentEvent(render)).toEqual(render);
  });

  it("keeps the saved design's id of a render only when it is an id", () => {
    const base = { type: "render", imageUrl: "https://v3.fal.media/x.jpg", items: [], total: 0, currency: "GBP" };
    const id = "99999999-9999-4999-8999-999999999999";

    expect(parseAgentEvent({ ...base, designId: id })).toEqual({ ...base, designId: id });
    for (const designId of ["../../admin", "", 7, null, "javascript:alert(1)"]) {
      expect(parseAgentEvent({ ...base, designId })).toEqual(base);
    }
  });

  it("accepts a limit event with a known reason and nothing else", () => {
    for (const reason of ["quota", "paused", "unavailable", "project-used-up", "project-rooms", "project-unavailable"]) {
      expect(parseAgentEvent({ type: "limit", reason, message: "No picture was made." })).toEqual({
        type: "limit",
        reason,
        message: "No picture was made.",
      });
    }
    expect(parseAgentEvent({ type: "limit", reason: "because", message: "x" })).toBeNull();
    expect(parseAgentEvent({ type: "limit", reason: "quota" })).toBeNull();
  });

  it("rejects a render event with a malformed list", () => {
    expect(parseAgentEvent({ ...render, items: [{ name: "x" }] })).toBeNull();
    expect(parseAgentEvent({ ...render, currency: "USD" })).toBeNull();
    expect(parseAgentEvent({ ...render, total: "899" })).toBeNull();
    expect(parseAgentEvent({ ...render, imageUrl: 5 })).toBeNull();
  });

  it("rejects what is not an event", () => {
    for (const value of [null, 5, "done", [], {}, { type: 1 }]) {
      expect(parseAgentEvent(value)).toBeNull();
    }
  });
});
