// @vitest-environment node
import type Anthropic from "@anthropic-ai/sdk";
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import { demoCatalog } from "@/catalog/demo";
import { clearCatalogCache, loadCatalog } from "@/catalog/live";
import { buildSystemPrompt } from "@/tools/prompt";
import type { AgentEvent, ChatTurn } from "./events";
import { MAX_MODEL_TURNS, runAgent } from "./loop";
import {
  PHOTO_URL,
  REFERENCE_URL,
  RENDER_URL,
  STORED_PRODUCTS_URL,
  collect,
  fakeModel,
  fakeProductImageStore,
  fakeRender,
  noPhoto,
  reply,
  settings,
  spyCatalog,
  text,
  tool,
  toolResults,
  toolUse,
  withPhoto,
} from "./test-helpers";

const hello: ChatTurn[] = [{ role: "user", text: "Hello" }];

/** Catalogue pictures are "stored" without any upload. */
const { storeProductImage } = fakeProductImageStore();

function types(events: AgentEvent[]): string[] {
  return events.map((event) => event.type);
}

function resultText(block: Anthropic.ToolResultBlockParam): string {
  return typeof block.content === "string" ? block.content : JSON.stringify(block.content);
}

let logged: MockInstance<typeof console.error>;

beforeEach(() => {
  logged = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  logged.mockRestore();
});

describe("runAgent", () => {
  it("yields a text-only reply as text, then done", async () => {
    const { model, requests } = fakeModel([reply([text("Which wall would you like to change?")])]);
    const { render, calls } = fakeRender();

    const events = await collect(
      runAgent({
        tool: tool("wall-texture"),
        settings: settings(),
        turns: hello,
        attachments: noPhoto,
        deps: { model, catalog: demoCatalog, render, storeProductImage },
      }),
    );

    expect(events).toEqual([
      { type: "text", text: "Which wall would you like to change?" },
      { type: "done" },
    ]);
    expect(requests).toHaveLength(1);
    expect(calls).toHaveLength(0);
  });

  it("gives the model the tool's system prompt, built from the settings", async () => {
    const { model, requests } = fakeModel([reply([text("Hi")])]);
    const current = settings({ market: "DE", budget: { max: 900 }, requirements: "Keep the piano." });

    await collect(
      runAgent({
        tool: tool("interior-design"),
        settings: current,
        turns: hello,
        attachments: noPhoto,
        deps: { model, catalog: demoCatalog, render: fakeRender().render, storeProductImage },
      }),
    );

    expect(requests[0].system).toBe(buildSystemPrompt(tool("interior-design"), current));
  });

  it("tells the model the products are real offers when the catalogue is live", async () => {
    const { model, requests } = fakeModel([reply([text("Hi")])]);
    const current = settings({ market: "DE" });
    clearCatalogCache();
    const live = await loadCatalog("DE", {
      env: { LIVE_CATALOG_MARKETS: "DE" },
      fetchRows: async () => [
        {
          id: "a",
          name: "Sofa",
          category: "sofa",
          currency: "EUR",
          price_minor: 50000,
          delivery_cost_minor: null,
          availability: "unknown",
          width_cm: null,
          images: ["https://img.example/a.jpg"],
          product_url: "https://shop.example/a",
          affiliate_url: null,
          merchant_id: "awin-501",
          merchants: { name: "Musterhaus Möbel", delivery_fee_minor: null },
        },
      ],
    });

    await collect(
      runAgent({
        tool: tool("interior-design"),
        settings: current,
        turns: hello,
        attachments: noPhoto,
        deps: { model, catalog: live, render: fakeRender().render, storeProductImage },
      }),
    );

    expect(requests[0].system).toBe(
      buildSystemPrompt(tool("interior-design"), current, "en", { liveCatalog: true }),
    );
  });

  it("offers search_catalog only to tools that use the catalogue", async () => {
    const offered = async (slug: string) => {
      const { model, requests } = fakeModel([reply([text("Hi")])]);
      await collect(
        runAgent({
          tool: tool(slug),
          settings: settings(),
          turns: hello,
          attachments: noPhoto,
          deps: { model, catalog: demoCatalog, render: fakeRender().render, storeProductImage },
        }),
      );
      return requests[0].tools.map((definition) => definition.name);
    };

    expect(await offered("interior-design")).toEqual(["search_catalog", "render_room"]);
    expect(await offered("wall-texture")).toEqual(["render_room"]);
  });

  it("sends the conversation in order and drops the opening assistant message", async () => {
    const { model, requests } = fakeModel([reply([text("Sure")])]);
    const turns: ChatTurn[] = [
      { role: "assistant", text: tool("wall-texture").brief.firstMessage },
      { role: "user", text: "Paint the walls green" },
      { role: "assistant", text: "Which green?" },
      { role: "user", text: "Sage" },
    ];

    await collect(
      runAgent({
        tool: tool("wall-texture"),
        settings: settings(),
        turns,
        attachments: noPhoto,
        deps: { model, catalog: demoCatalog, render: fakeRender().render, storeProductImage },
      }),
    );

    const sent = requests[0].messages;
    expect(sent.map((message) => message.role)).toEqual(["user", "assistant", "user"]);
    expect(sent[0].content).toBe("Paint the walls green");
    expect(sent[1].content).toBe("Which green?");
    expect(JSON.stringify(sent[2].content)).toContain("Sage");
    expect(JSON.stringify(sent[2].content)).toContain("no room photo is attached");
  });

  it("shows the model the photo with the latest message and says it is attached", async () => {
    const { model, requests } = fakeModel([reply([text("Nice room")])]);

    await collect(
      runAgent({
        tool: tool("wall-texture"),
        settings: settings(),
        turns: hello,
        // Wall Texture takes no reference picture, so this one is ignored.
        attachments: withPhoto({ referenceUrl: REFERENCE_URL }),
        deps: { model, catalog: demoCatalog, render: fakeRender().render, storeProductImage },
      }),
    );

    const content = requests[0].messages[0].content;
    expect(content).toEqual([
      { type: "image", source: { type: "url", url: PHOTO_URL } },
      { type: "text", text: "Hello" },
      { type: "text", text: expect.stringContaining("a room photo is attached") },
    ]);
  });

  it("shows the reference picture too when the tool accepts one", async () => {
    const { model, requests } = fakeModel([reply([text("Got both")])]);

    await collect(
      runAgent({
        tool: tool("style-transfer"),
        settings: settings(),
        turns: hello,
        attachments: withPhoto({ referenceUrl: REFERENCE_URL }),
        deps: { model, catalog: demoCatalog, render: fakeRender().render, storeProductImage },
      }),
    );

    const content = requests[0].messages[0].content;
    expect(content).toEqual([
      { type: "image", source: { type: "url", url: PHOTO_URL } },
      { type: "image", source: { type: "url", url: REFERENCE_URL } },
      { type: "text", text: "Hello" },
      { type: "text", text: expect.stringContaining("reference picture is attached") },
    ]);
  });

  it("runs search_catalog against the catalogue with the settings' market and feeds the result back", async () => {
    const { model, requests } = fakeModel([
      reply([
        text("Let me look."),
        toolUse("search_catalog", { category: "sofa", maxPrice: 1000 }),
      ]),
      reply([text("I found two sofas.")]),
    ]);
    const { catalog, searches } = spyCatalog();

    const events = await collect(
      runAgent({
        tool: tool("interior-design"),
        settings: settings({ market: "DE" }),
        turns: hello,
        attachments: withPhoto(),
        deps: { model, catalog, render: fakeRender().render, storeProductImage },
      }),
    );

    expect(searches).toEqual([{ market: "DE", category: "sofa", maxPrice: 1000 }]);

    expect(requests).toHaveLength(2);
    // The assistant turn goes back unchanged, then the result of its tool call.
    const second = requests[1].messages;
    expect(second[second.length - 2]).toEqual({
      role: "assistant",
      content: [
        text("Let me look."),
        expect.objectContaining({ type: "tool_use", name: "search_catalog" }),
      ],
    });
    const [result] = toolResults(requests[1]);
    expect(result.is_error).toBeFalsy();
    const found = JSON.parse(resultText(result));
    expect(found.currency).toBe("EUR");
    expect(found.products).toEqual([
      expect.objectContaining({ id: "navy-velvet-sofa-de", price: 799 }),
      expect.objectContaining({ id: "light-grey-oak-sofa-de", price: 899 }),
    ]);

    expect(types(events)).toEqual(["text", "status", "text", "done"]);
    expect(events[events.length - 2]).toEqual({
      type: "text",
      text: "\n\nI found two sofas.",
    });
  });

  // Review Focus 2
  it("rejects render_room when the products cost more than the budget, without rendering", async () => {
    const { model, requests } = fakeModel([
      reply([
        toolUse("render_room", {
          instruction: "Furnish the room with both sofas.",
          products: [
            { id: "mustard-velvet-sofa-gb", quantity: 1 },
            { id: "navy-velvet-sofa-gb", quantity: 1 },
          ],
        }),
      ]),
      reply([text("That is over your budget.")]),
    ]);
    const { render, calls } = fakeRender();

    const events = await collect(
      runAgent({
        tool: tool("interior-design"),
        settings: settings({ budget: { max: 1500 } }),
        turns: hello,
        attachments: withPhoto(),
        deps: { model, catalog: demoCatalog, render, storeProductImage },
      }),
    );

    expect(calls).toHaveLength(0);
    const [result] = toolResults(requests[1]);
    expect(result.is_error).toBe(true);
    expect(resultText(result)).toContain("£1,978");
    expect(resultText(result)).toContain("£1,500");
    expect(types(events)).toEqual(["text", "done"]);
  });

  // Review Focus 3
  it("refuses render_room when no photo has been uploaded, without rendering", async () => {
    const { model, requests } = fakeModel([
      reply([toolUse("render_room", { instruction: "Paint the walls sage green." })]),
      reply([text("Please upload a photo of the room first.")]),
    ]);
    const { render, calls } = fakeRender();

    const events = await collect(
      runAgent({
        tool: tool("wall-texture"),
        settings: settings(),
        turns: hello,
        attachments: noPhoto,
        deps: { model, catalog: demoCatalog, render, storeProductImage },
      }),
    );

    expect(calls).toHaveLength(0);
    const [result] = toolResults(requests[1]);
    expect(result.is_error).toBe(true);
    expect(resultText(result)).toMatch(/no photo/i);
    expect(resultText(result)).toMatch(/ask the user to upload/i);
    expect(types(events)).toEqual(["text", "done"]);
  });

  // Review Focus 6
  it("refuses render_room with a product id the model invented, without rendering", async () => {
    const { model, requests } = fakeModel([
      reply([
        toolUse("render_room", {
          instruction: "Add a sofa.",
          products: [
            { id: "navy-velvet-sofa-gb", quantity: 1 },
            { id: "pink-cloud-sofa-gb", quantity: 1 },
          ],
        }),
      ]),
      reply([text("Let me search again.")]),
    ]);
    const { render, calls } = fakeRender();

    const events = await collect(
      runAgent({
        tool: tool("interior-design"),
        settings: settings(),
        turns: hello,
        attachments: withPhoto(),
        deps: { model, catalog: demoCatalog, render, storeProductImage },
      }),
    );

    expect(calls).toHaveLength(0);
    const [result] = toolResults(requests[1]);
    expect(result.is_error).toBe(true);
    expect(resultText(result)).toMatch(/unknown product id/i);
    expect(resultText(result)).toContain("pink-cloud-sofa-gb");
    expect(resultText(result)).not.toContain("navy-velvet-sofa-gb");
    expect(types(events)).toEqual(["text", "done"]);
  });

  it("renders a valid render_room call and shows the picture with its shopping list", async () => {
    const { model, requests } = fakeModel([
      reply([
        toolUse("render_room", {
          instruction: "Put a bedside table on each side of the bed, with one lamp.",
          products: [
            { id: "oak-bedside-table-gb", quantity: 2 },
            { id: "sage-ceramic-table-lamp-gb", quantity: 1 },
          ],
        }),
      ]),
      reply([text("Done: two bedside tables and a lamp.")]),
    ]);
    const { render, calls } = fakeRender();

    const events = await collect(
      runAgent({
        tool: tool("interior-design"),
        settings: settings({ budget: { max: 223 } }),
        turns: hello,
        attachments: withPhoto(),
        deps: { model, catalog: demoCatalog, render, storeProductImage },
      }),
    );

    // The photo first, then the products' packshots as they are in storage.
    expect(calls).toHaveLength(1);
    expect(calls[0].photoUrl).toBe(PHOTO_URL);
    expect(calls[0].referenceUrls).toEqual([
      `${STORED_PRODUCTS_URL}/catalog-demo/oak-bedside-table.jpg`,
      `${STORED_PRODUCTS_URL}/catalog-demo/sage-ceramic-table-lamp.jpg`,
    ]);
    expect(calls[0].aspect).toEqual({ width: 4032, height: 3024 });
    expect(calls[0].instruction).toContain(
      "Put a bedside table on each side of the bed, with one lamp.",
    );

    expect(types(events)).toEqual(["status", "render", "text", "done"]);
    expect(events[0]).toEqual({ type: "status", message: "Rendering the room" });
    expect(events[1]).toEqual({
      type: "render",
      imageUrl: RENDER_URL,
      items: [
        {
          productId: "oak-bedside-table-gb",
          name: "Oak bedside table with drawer and open shelf",
          price: 89,
          quantity: 2,
          illustrative: true,
        },
        {
          productId: "sage-ceramic-table-lamp-gb",
          name: "Sage green ceramic table lamp with linen shade",
          price: 45,
          quantity: 1,
          illustrative: true,
        },
      ],
      // 89 × 2 + 45 × 1
      total: 223,
      currency: "GBP",
    });

    const [result] = toolResults(requests[1]);
    expect(result.is_error).toBeFalsy();
  });

  it("answers every tool call of one model turn in a single message", async () => {
    const { model, requests } = fakeModel([
      reply([
        toolUse("search_catalog", { category: "sofa" }),
        toolUse("search_catalog", { category: "rug" }),
      ]),
      reply([text("Here is what I found.")]),
    ]);

    await collect(
      runAgent({
        tool: tool("interior-design"),
        settings: settings(),
        turns: hello,
        attachments: withPhoto(),
        deps: { model, catalog: demoCatalog, render: fakeRender().render, storeProductImage },
      }),
    );

    const results = toolResults(requests[1]);
    expect(results).toHaveLength(2);
    const asked = requests[1].messages[requests[1].messages.length - 2];
    const ids = (asked.content as Anthropic.ToolUseBlock[]).map((block) => block.id);
    expect(results.map((result) => result.tool_use_id)).toEqual(ids);
  });

  it(`stops after ${MAX_MODEL_TURNS} model turns with an error`, async () => {
    expect(MAX_MODEL_TURNS).toBe(8);
    // A model that never stops searching.
    const { model, requests } = fakeModel([
      reply([toolUse("search_catalog", { category: "sofa" })]),
    ]);

    const events = await collect(
      runAgent({
        tool: tool("interior-design"),
        settings: settings(),
        turns: hello,
        attachments: withPhoto(),
        deps: { model, catalog: demoCatalog, render: fakeRender().render, storeProductImage },
      }),
    );

    expect(requests).toHaveLength(8);
    expect(events.filter((event) => event.type === "error")).toHaveLength(1);
    expect(types(events).slice(-2)).toEqual(["error", "done"]);
  });

  it("briefs the agent for the page's language and tells a German page of a failure in German", async () => {
    const { model, requests } = fakeModel([new Error("down")]);

    const events = await collect(
      runAgent({
        tool: tool("wall-texture"),
        locale: "de",
        settings: settings(),
        turns: hello,
        attachments: noPhoto,
        deps: { model, catalog: demoCatalog, render: fakeRender().render, storeProductImage },
      }),
    );

    expect(requests[0].system).toBe(buildSystemPrompt(tool("wall-texture"), settings(), "de"));
    expect(events[0]).toEqual({
      type: "error",
      message: "Der Assistent konnte nicht antworten. Bitte versuchen Sie es gleich noch einmal.",
    });
  });

  it("turns a thrown model error into one error event and done, with no stack trace", async () => {
    const failure = new Error("connect ECONNREFUSED 10.0.0.7:443 key=sk-ant-secret-123");
    const { model } = fakeModel([failure]);

    const events = await collect(
      runAgent({
        tool: tool("wall-texture"),
        settings: settings(),
        turns: hello,
        attachments: noPhoto,
        deps: { model, catalog: demoCatalog, render: fakeRender().render, storeProductImage },
      }),
    );

    expect(types(events)).toEqual(["error", "done"]);
    const [error] = events;
    const message = error.type === "error" ? error.message : "";
    expect(message).not.toBe("");
    expect(message).not.toContain("ECONNREFUSED");
    expect(message).not.toContain("sk-ant");
    expect(message).not.toMatch(/\bat\s.+:\d+/);
    expect(message).not.toContain(failure.stack ?? "no stack");

    // The log names the kind of failure, not its message, which could quote a key.
    const logLines = logged.mock.calls.map((call) => call.join(" ")).join("\n");
    expect(logLines).not.toContain("sk-ant");
  });

  it("keeps the text already streamed when the model fails later, then reports the error", async () => {
    const { model } = fakeModel([
      reply([text("Searching."), toolUse("search_catalog", {})]),
      new Error("boom"),
    ]);

    const events = await collect(
      runAgent({
        tool: tool("interior-design"),
        settings: settings(),
        turns: hello,
        attachments: withPhoto(),
        deps: { model, catalog: demoCatalog, render: fakeRender().render, storeProductImage },
      }),
    );

    expect(types(events)).toEqual(["text", "status", "error", "done"]);
  });

  it("reports a refusal as an error and runs none of that turn's tools", async () => {
    const { model, requests } = fakeModel([
      reply([toolUse("render_room", { instruction: "Paint the walls." })], "refusal"),
    ]);
    const { render, calls } = fakeRender();

    const events = await collect(
      runAgent({
        tool: tool("wall-texture"),
        settings: settings(),
        turns: hello,
        attachments: withPhoto(),
        deps: { model, catalog: demoCatalog, render, storeProductImage },
      }),
    );

    expect(types(events)).toEqual(["error", "done"]);
    expect(calls).toHaveLength(0);
    expect(requests).toHaveLength(1);
  });

  it("does not run a tool call that was cut off by the output limit", async () => {
    const { model } = fakeModel([
      reply([toolUse("render_room", { instruction: "Paint the wa" })], "max_tokens"),
    ]);
    const { render, calls } = fakeRender();

    const events = await collect(
      runAgent({
        tool: tool("wall-texture"),
        settings: settings(),
        turns: hello,
        attachments: withPhoto(),
        deps: { model, catalog: demoCatalog, render, storeProductImage },
      }),
    );

    expect(types(events)).toEqual(["error", "done"]);
    expect(calls).toHaveLength(0);
  });

  it("reports an error when a tool breaks instead of ending the stream without done", async () => {
    const { model } = fakeModel([reply([toolUse("search_catalog", { category: "sofa" })])]);
    const broken = {
      search() {
        throw new Error("feed offline at /srv/feed.ts:12");
      },
      get: () => undefined,
    };

    const events = await collect(
      runAgent({
        tool: tool("interior-design"),
        settings: settings(),
        turns: hello,
        attachments: withPhoto(),
        deps: { model, catalog: broken, render: fakeRender().render, storeProductImage },
      }),
    );

    expect(types(events)).toEqual(["status", "error", "done"]);
    expect(JSON.stringify(events)).not.toContain("feed offline");
  });

  // Accounts plan, Task 3: usage per model turn, through a callback.
  describe("usage reporting", () => {
    const usage = (input: number, output: number) => ({
      input_tokens: input,
      output_tokens: output,
      cache_creation_input_tokens: null,
      cache_read_input_tokens: null,
    });

    function run(onUsage: ((usage: { inputTokens: number; outputTokens: number }) => unknown) | undefined) {
      const { model } = fakeModel([
        { ...reply([toolUse("render_room", { instruction: "Paint the wall sage green." })]), usage: usage(1200, 80) },
        { ...reply([text("Done: the wall is sage green.")]), usage: usage(1500, 40) },
      ]);
      return collect(
        runAgent({
          tool: tool("wall-texture"),
          settings: settings(),
          turns: hello,
          attachments: withPhoto(),
          deps: { model, catalog: demoCatalog, render: fakeRender().render, storeProductImage, onUsage },
        }),
      );
    }

    it("reports the tokens of every model turn, in order", async () => {
      const seen: { inputTokens: number; outputTokens: number }[] = [];

      await run((turn) => void seen.push(turn));

      expect(seen).toEqual([
        { inputTokens: 1200, outputTokens: 80 },
        { inputTokens: 1500, outputTokens: 40 },
      ]);
    });

    it("counts tokens written to and read from the cache as input tokens", async () => {
      const seen: { inputTokens: number; outputTokens: number }[] = [];
      const { model } = fakeModel([
        {
          ...reply([text("Hello")]),
          usage: { input_tokens: 100, output_tokens: 7, cache_creation_input_tokens: 30, cache_read_input_tokens: 900 },
        },
      ]);

      await collect(
        runAgent({
          tool: tool("wall-texture"),
          settings: settings(),
          turns: hello,
          attachments: noPhoto,
          deps: {
            model,
            catalog: demoCatalog,
            render: fakeRender().render,
            storeProductImage,
            onUsage: (turn) => void seen.push(turn),
          },
        }),
      );

      expect(seen).toEqual([{ inputTokens: 1030, outputTokens: 7 }]);
    });

    it("yields exactly the same events with a callback, without one, and with one that fails", async () => {
      const without = await run(undefined);
      const withCallback = await run(() => {});
      const failing = await run(() => Promise.reject(new Error("the usage store is down")));
      const throwing = await run(() => {
        throw new Error("the usage store is down");
      });

      expect(types(without)).toEqual(["status", "render", "text", "done"]);
      expect(withCallback).toEqual(without);
      expect(failing).toEqual(without);
      expect(throwing).toEqual(without);
    });

    it("reports nothing for a turn whose reply carries no usage", async () => {
      const onUsage = vi.fn();
      const { model } = fakeModel([reply([text("Hello")])]);

      await collect(
        runAgent({
          tool: tool("wall-texture"),
          settings: settings(),
          turns: hello,
          attachments: noPhoto,
          deps: { model, catalog: demoCatalog, render: fakeRender().render, storeProductImage, onUsage },
        }),
      );

      expect(onUsage).not.toHaveBeenCalled();
    });
  });

  // Review Focus 4 and 5: a render refused by a limit ends the reply.
  it("stops without another model turn when a render is refused by a limit", async () => {
    const { model, requests } = fakeModel([
      reply([
        toolUse("render_room", { instruction: "Paint the wall sage green." }),
        toolUse("render_room", { instruction: "Paint the wall navy." }),
      ]),
      reply([text("This must never be asked for.")]),
    ]);
    const { render, calls } = fakeRender();

    const events = await collect(
      runAgent({
        tool: tool("wall-texture"),
        settings: settings(),
        turns: hello,
        attachments: withPhoto(),
        deps: {
          model,
          catalog: demoCatalog,
          render,
          storeProductImage,
          beforeRender: async () => ({ reason: "quota", message: "No free designs are left this month." }),
        },
      }),
    );

    expect(events).toEqual([
      { type: "limit", reason: "quota", message: "No free designs are left this month." },
      { type: "done" },
    ]);
    expect(calls).toHaveLength(0);
    expect(requests).toHaveLength(1);
  });
});
