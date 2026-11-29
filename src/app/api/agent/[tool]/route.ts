import { checkAccess } from "@/agent/access";
import { isConnected, readAgentEnv } from "@/agent/config";
import { type AgentEvent, encodeAgentEvent } from "@/agent/events";
import { runAgent } from "@/agent/loop";
import { createModelClient } from "@/agent/model";
import { createProductImageStore } from "@/agent/product-images";
import { createRenderFn } from "@/agent/render";
import { agentRequestSchema, describeIssues } from "@/agent/request";
import { demoCatalog } from "@/catalog/demo";
import { getTool } from "@/tools/registry";

export const dynamic = "force-dynamic";
// A reply can wait on several model turns and a render.
export const maxDuration = 300;

/** A conversation of the largest size allowed is far smaller than this. */
const MAX_BODY_BYTES = 512 * 1024;

function refuse(status: number, error: string): Response {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

/** The agent's events as a server-sent event stream. */
function eventStream(events: AsyncGenerator<AgentEvent>): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const next = await events.next();
      if (next.done) {
        controller.close();
      } else {
        controller.enqueue(encoder.encode(encodeAgentEvent(next.value)));
      }
    },
    async cancel() {
      // The reader went away: stop the agent at its next step.
      await events.return(undefined);
    },
  });
}

/**
 * Runs one tool's agent on a conversation and streams its events.
 *
 * Body: `{ settings, turns, attachments }`, see `agentRequestSchema`.
 * Response: `text/event-stream`, one `data: <AgentEvent as JSON>` frame per
 * event, ending with `{"type":"done"}`. Refusals before the stream starts are
 * JSON: `{ error }` with status 401, 503, 404 or 400.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ tool: string }> },
): Promise<Response> {
  // Access first: nothing else happens for a request without the code.
  const denied = checkAccess(request);
  if (denied) {
    return denied;
  }

  const env = readAgentEnv();
  if (!isConnected(env)) {
    return refuse(503, "The agent is not connected.");
  }

  const { tool: slug } = await context.params;
  const tool = getTool(slug);
  if (!tool || tool.pipeline === "planned") {
    return refuse(404, "There is no such tool.");
  }

  const announced = Number(request.headers.get("content-length"));
  if (Number.isFinite(announced) && announced > MAX_BODY_BYTES) {
    return refuse(400, "The request is too large.");
  }
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return refuse(400, "The request body must be JSON.");
  }
  const parsed = agentRequestSchema.safeParse(json);
  if (!parsed.success) {
    return refuse(400, `The request is not valid. ${describeIssues(parsed.error)}`);
  }

  // Only now are the clients constructed, with keys that stay on the server.
  const events = runAgent({
    tool,
    settings: parsed.data.settings,
    turns: parsed.data.turns,
    attachments: parsed.data.attachments,
    deps: {
      model: createModelClient({
        apiKey: env.anthropicApiKey,
        model: env.model,
        signal: request.signal,
      }),
      catalog: demoCatalog,
      render: createRenderFn({ falKey: env.falKey, signal: request.signal }),
      storeProductImage: createProductImageStore({ falKey: env.falKey }),
    },
  });

  return new Response(eventStream(events), {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      // Tells a reverse proxy in front of the site not to buffer the stream.
      "X-Accel-Buffering": "no",
    },
  });
}
