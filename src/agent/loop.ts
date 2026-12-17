import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { isLive } from "@/catalog/live";
import type { Catalog } from "@/catalog/types";
import { buildSystemPrompt } from "@/tools/prompt";
import type { ToolDefinition, ToolSettings } from "@/tools/types";
import type { AgentEvent, Attachments, ChatTurn } from "./events";
import { describeFailure } from "./log";
import type { StoreProductImage } from "./product-images";
import type { RenderFn } from "./render";
import { type AfterRender, type BeforeRender, executeServerTool, toolDefinitions } from "./server-tools";

export type { AgentEvent, Attachments, ChatTurn, RenderedItem } from "./events";
export type { RenderFn } from "./render";

/** One request to the model: the Messages API fields the loop sets. */
export type ModelRequest = {
  system: string;
  tools: Anthropic.Tool[];
  messages: Anthropic.MessageParam[];
};

/** The part of the model's finished message the loop reads. */
export type ModelReply = Pick<Anthropic.Message, "content" | "stop_reason"> & {
  /** The tokens the turn used, as the API counts them. */
  usage?: Pick<
    Anthropic.Usage,
    "input_tokens" | "output_tokens" | "cache_creation_input_tokens" | "cache_read_input_tokens"
  >;
};

/** The tokens of one model turn. Cached input counts as input. */
export type ModelTurnUsage = { inputTokens: number; outputTokens: number };

export type ModelEvent =
  /** A piece of the reply's text, as it is written. */
  | { type: "text"; text: string }
  /** The finished message. Always the last event of a turn. */
  | { type: "message"; message: ModelReply };

/**
 * A thin interface over the Anthropic Messages API: one streamed model turn.
 * `createModelClient` implements it with the SDK; tests inject a fake.
 */
export interface ModelClient {
  stream(request: ModelRequest): AsyncIterable<ModelEvent>;
}

/** How many times the model may be called for one user message. */
export const MAX_MODEL_TURNS = 8;


/**
 * The conversation as the model receives it. The chat opens with the tool's
 * first message, but the API wants the user to speak first, so assistant turns
 * before the first user turn are left out; the system prompt quotes that
 * opening message instead. The pictures go with the user's latest message.
 */
function buildMessages(
  tool: ToolDefinition,
  turns: ChatTurn[],
  attachments: Attachments,
): Anthropic.MessageParam[] {
  const firstUser = turns.findIndex((turn) => turn.role === "user");
  const kept = firstUser === -1 ? [] : turns.slice(firstUser);
  const built: Anthropic.MessageParam[] = kept.map((turn) => ({
    role: turn.role,
    content: turn.text,
  }));

  const last = kept[kept.length - 1];
  if (!last || last.role !== "user") {
    return built;
  }

  const referenceUrl = tool.acceptsReference ? attachments.referenceUrl : null;
  const pictures: Anthropic.ImageBlockParam[] = [];
  const notes: string[] = [];
  if (attachments.photoUrl !== null) {
    pictures.push({ type: "image", source: { type: "url", url: attachments.photoUrl } });
    notes.push("a room photo is attached (the first picture)");
  } else {
    notes.push("no room photo is attached yet");
  }
  if (referenceUrl !== null) {
    pictures.push({ type: "image", source: { type: "url", url: referenceUrl } });
    notes.push(
      `a reference picture is attached (the ${pictures.length === 1 ? "first" : "second"} picture)`,
    );
  }

  built[built.length - 1] = {
    role: "user",
    content: [
      ...pictures,
      { type: "text", text: last.text },
      { type: "text", text: `[Attachments: ${notes.join("; ")}.]` },
    ],
  };
  return built;
}

/**
 * Runs one tool's agent for the user's latest message: calls the model, runs
 * the tools it asks for, feeds the results back, and repeats until the model
 * has nothing more to do. Yields what the workspace shows; the last event is
 * always `done`. Failures become one `error` event, never a thrown error.
 */
export async function* runAgent(input: {
  tool: ToolDefinition;
  /** The language of the page: the agent replies in it, and the errors are written in it. English when left out. */
  locale?: Locale;
  settings: ToolSettings;
  turns: ChatTurn[];
  attachments: Attachments;
  deps: {
    model: ModelClient;
    catalog: Catalog;
    render: RenderFn;
    storeProductImage: StoreProductImage;
    /**
     * Told the tokens of every model turn, once its message is complete. It
     * only listens: what it returns is ignored, and if it fails the reply goes
     * on exactly as it would have.
     */
    onUsage?: (usage: ModelTurnUsage) => unknown;
    /** Asked right before every image request; see `ToolContext`. */
    beforeRender?: BeforeRender;
    /** Given every finished render before it is shown; see `ToolContext`. */
    afterRender?: AfterRender;
  };
}): AsyncGenerator<AgentEvent> {
  const { tool, settings, attachments, deps } = input;
  const locale = input.locale ?? "en";
  const messages = getDictionary(locale).agent;

  try {
    const request: ModelRequest = {
      system: buildSystemPrompt(tool, settings, locale, { liveCatalog: isLive(deps.catalog) }),
      tools: toolDefinitions(tool),
      messages: buildMessages(tool, input.turns, attachments),
    };
    let wroteText = false;

    for (let turn = 0; turn < MAX_MODEL_TURNS; turn += 1) {
      let reply: ModelReply | null = null;
      let startOfTurn = true;
      for await (const event of deps.model.stream(request)) {
        if (event.type === "message") {
          reply = event.message;
        } else if (event.text !== "") {
          // Text from separate model turns is one reply to the user: keep the
          // turns apart with a paragraph break.
          yield { type: "text", text: startOfTurn && wroteText ? `\n\n${event.text}` : event.text };
          startOfTurn = false;
          wroteText = true;
        }
      }
      if (reply === null) {
        throw new Error("The model stream ended without a message");
      }
      if (reply.usage && deps.onUsage) {
        try {
          await deps.onUsage({
            inputTokens:
              reply.usage.input_tokens +
              (reply.usage.cache_creation_input_tokens ?? 0) +
              (reply.usage.cache_read_input_tokens ?? 0),
            outputTokens: reply.usage.output_tokens,
          });
        } catch (error) {
          console.error(`[agent] usage was not recorded: ${describeFailure(error)}`);
        }
      }

      // A refusal or the output limit can cut a tool call off mid-input, so
      // that turn's tools are never run.
      if (reply.stop_reason === "refusal") {
        yield { type: "error", message: messages.refused };
        yield { type: "done" };
        return;
      }
      const calls = reply.content.filter((block) => block.type === "tool_use");
      if (calls.length === 0) {
        yield { type: "done" };
        return;
      }
      if (reply.stop_reason === "max_tokens") {
        yield { type: "error", message: messages.cutOff };
        yield { type: "done" };
        return;
      }

      // The whole assistant turn goes back unchanged, thinking blocks included.
      request.messages.push({ role: "assistant", content: reply.content });

      // Every call of the turn is answered in one user message.
      const results: Anthropic.ToolResultBlockParam[] = [];
      for (const call of calls) {
        const result = yield* executeServerTool(
          { name: call.name, input: call.input },
          {
            tool,
            locale,
            settings,
            attachments,
            catalog: deps.catalog,
            render: deps.render,
            storeProductImage: deps.storeProductImage,
            beforeRender: deps.beforeRender,
            afterRender: deps.afterRender,
          },
        );
        if (result.stop) {
          // A limit was reached: the user has been told, and the model is not
          // asked again.
          yield { type: "done" };
          return;
        }
        results.push({
          type: "tool_result",
          tool_use_id: call.id,
          content: result.content,
          ...(result.isError ? { is_error: true } : {}),
        });
      }
      request.messages.push({ role: "user", content: results });
    }

    yield { type: "error", message: messages.tooManySteps };
    yield { type: "done" };
  } catch (error) {
    console.error(`[agent] ${tool.slug} failed: ${describeFailure(error)}`);
    yield { type: "error", message: messages.failed };
    yield { type: "done" };
  }
}
