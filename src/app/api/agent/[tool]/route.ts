import { checkAccess } from "@/agent/access";
import { isConnected, readAgentEnv } from "@/agent/config";
import { type AgentEvent, encodeAgentEvent } from "@/agent/events";
import { describeFailure } from "@/agent/log";
import { runAgent } from "@/agent/loop";
import { createModelClient } from "@/agent/model";
import { createProductImageStore } from "@/agent/product-images";
import { createRenderFn } from "@/agent/render";
import { agentRequestSchema, describeIssues } from "@/agent/request";
import { paymentsEnabled } from "@/billing/config";
import { getBillingSource } from "@/billing/current-source";
import { loadCatalog } from "@/catalog/live";
import { getAccountSource } from "@/designs/current-source";
import { previewDataUrl } from "@/designs/preview";
import { saveDesign } from "@/designs/store";
import { getTool } from "@/tools/registry";
import { getUsageSource } from "@/usage/current-source";
import { checkLimits, limitMessage } from "@/usage/limits";
import { usageRecorder } from "@/usage/record";

export const dynamic = "force-dynamic";
// A reply can wait on several model turns and a render.
export const maxDuration = 300;

/** A conversation of the largest size allowed is far smaller than this. */
const MAX_BODY_BYTES = 512 * 1024;

/** `reason` lets the workspace tell the refusals apart without reading the text. */
function refuse(status: number, error: string, reason?: string): Response {
  return Response.json(
    reason === undefined ? { error } : { error, reason },
    { status, headers: { "Cache-Control": "no-store" } },
  );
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
 * Body: `{ locale, settings, turns, attachments }`, see `agentRequestSchema`.
 * Response: `text/event-stream`, one `data: <AgentEvent as JSON>` frame per
 * event, ending with `{"type":"done"}`. Refusals before the stream starts are
 * JSON, `{ error, reason? }`: 401 without a signed-in, confirmed user, 403 for
 * another site's request, 503 while the agent is not connected, 404, 400, 429
 * when the month's free designs are used up ("quota"), and 503 when the tools
 * are paused for the day ("paused") or the usage cannot be read
 * ("unavailable").
 *
 * The order matters: who is asking, then whether the limits allow it, and
 * only then is a model or image client made.
 */
/**
 * A free design's picture at preview size, or an empty picture when it cannot
 * be made: the image service's own address is never shown while payments are on.
 */
async function previewOrBlank(imageUrl: string): Promise<string> {
  return (await previewDataUrl(imageUrl)) ?? BLANK_PICTURE;
}

/** A transparent 1×1 GIF. */
const BLANK_PICTURE = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";

export async function POST(
  request: Request,
  context: { params: Promise<{ tool: string }> },
): Promise<Response> {
  // Access first: nothing else happens for a visitor who is not signed in.
  const access = await checkAccess(request);
  if ("denied" in access) {
    return access.denied;
  }
  const { session } = access;

  const env = readAgentEnv();
  if (!isConnected(env)) {
    return refuse(503, "The agent is not connected.", "not-connected");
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

  // The quota and the day's spending cap, before anything is spent. Both the
  // usage store and the account's data are taken hold of here, while the
  // request's cookies can still be read; the stream runs after this returns.
  const usage = await getUsageSource().catch(() => null);
  const { locale, project } = parsed.data;
  // While payments are on, a free design is kept as a preview, and a design
  // made with a paid project is attached to it; while they are off, nothing
  // here differs from before.
  const payments = paymentsEnabled();
  const billing = payments || project !== undefined ? await getBillingSource().catch(() => null) : null;
  const limits = project === undefined ? { source: usage } : { source: usage, project, billing };
  const verdict = await checkLimits(session, limits);
  if (!verdict.allowed) {
    const status = verdict.reason === "quota" ? 429 : verdict.reason.startsWith("project-") ? 409 : 503;
    return refuse(status, limitMessage(verdict.reason, locale), verdict.reason);
  }
  const accounts = await getAccountSource().catch(() => null);
  const record = usageRecorder({
    source: usage,
    userId: session.userId,
    toolSlug: tool.slug,
    model: env.model,
  });
  const { settings, attachments } = parsed.data;
  // One catalogue for the whole conversation: the products it searches are the
  // ones the render checks and the history stores.
  const catalog = await loadCatalog(settings.market);

  // Only now are the clients constructed, with keys that stay on the server.
  const events = runAgent({
    tool,
    locale,
    settings,
    turns: parsed.data.turns,
    attachments,
    deps: {
      model: createModelClient({
        apiKey: env.anthropicApiKey,
        model: env.model,
        signal: request.signal,
      }),
      catalog,
      render: createRenderFn({ falKey: env.falKey, signal: request.signal }),
      storeProductImage: createProductImageStore({ falKey: env.falKey }),
      onUsage: record.modelTurn,
      // Asked again before every picture, so that one conversation cannot
      // run past either limit.
      async beforeRender() {
        const again = await checkLimits(session, limits);
        return again.allowed ? null : { reason: again.reason, message: limitMessage(again.reason, locale) };
      },
      // A picture that was made is counted, then kept in the user's history.
      // Neither step may cost the user the picture they are about to see.
      async afterRender(rendered) {
        await record.render({ project: project !== undefined });
        if (accounts === null) {
          return payments ? { designId: null, imageUrl: await previewOrBlank(rendered.imageUrl), preview: true } : { designId: null };
        }
        let saved: { id: string; stored: boolean };
        try {
          saved = await saveDesign(
            {
              userId: session.userId,
              toolSlug: tool.slug,
              settings,
              photoUrl: rendered.photoUrl,
              renderUrl: rendered.imageUrl,
              items: rendered.items,
              total: rendered.total,
              currency: rendered.currency,
              // Always a preview while payments are on: attaching it to a
              // project is what shows it in full, so a design whose attach
              // fails stays a preview.
              ...(payments ? { preview: true } : {}),
            },
            { source: accounts, catalog },
          );
        } catch (error) {
          // Never the error's message: it can quote an address of a picture.
          console.error(`[agent] a design was not saved to the history: ${describeFailure(error)}`);
          return payments ? { designId: null, imageUrl: await previewOrBlank(rendered.imageUrl), preview: true } : { designId: null };
        }
        if (!payments) {
          return { designId: saved.id };
        }
        if (project !== undefined && billing !== null) {
          const attached = await billing
            .attachDesign(project.id, session.userId, saved.id, project.room)
            .catch(() => "failed" as const);
          if (attached === "ok") {
            return { designId: saved.id };
          }
          // Another tab took the last right, or the project changed: the
          // design stays a free preview, without an error.
          console.error(`[agent] a design was not attached to its project: ${attached}`);
        }
        return {
          designId: saved.id,
          imageUrl: saved.stored
            ? `/api/designs/${saved.id}/picture?kind=render`
            : await previewOrBlank(rendered.imageUrl),
          preview: true,
        };
      },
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
