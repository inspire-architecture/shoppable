import { describeFailure } from "@/agent/log";
import { getSession } from "@/auth/session";
import { getDesign } from "@/content/designs";
import { parseLinkId, safeOutboundUrl } from "@/lib/go-link";
import { getUsageSource } from "@/usage/current-source";
import type { LinkTarget, UsageSource } from "@/usage/source";
import { isBot } from "@/usage/track";

export const dynamic = "force-dynamic";

function notFound(): Response {
  return new Response("Not found", {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

/** Where the id leads, as the server has it stored. Never anything the request says. */
async function findTarget(raw: string, source: UsageSource | null): Promise<LinkTarget | null> {
  const id = parseLinkId(raw);
  if (id === null) {
    return null;
  }
  if (id.kind === "example") {
    const item = getDesign(id.slug)?.items[id.index];
    return item?.url
      ? { url: item.url, designId: null, productId: `example/${id.slug}/${id.index}`, retailer: item.retailer }
      : null;
  }
  return source === null ? null : source.findItemLink(id.itemId);
}

/**
 * The outbound link of a shopping list: `GET /go/<id>`. The id names a stored
 * link; the click is recorded and the visitor is sent to the stored address,
 * which must be an https URL. Every other id, and every stored address that
 * is not https, is a 404. The request cannot choose where it is sent: no
 * query parameter is read.
 *
 * A click that cannot be recorded still reaches the retailer. Robots are sent
 * on without being counted.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const { id } = await context.params;

  let source: UsageSource | null = null;
  let target: LinkTarget | null = null;
  try {
    source = await getUsageSource();
    target = await findTarget(id, source);
  } catch (error) {
    console.error(`[go] a link could not be looked up: ${describeFailure(error)}`);
    return notFound();
  }
  const url = safeOutboundUrl(target?.url);
  if (target === null || url === null) {
    return notFound();
  }

  if (source !== null && !isBot(request.headers.get("user-agent"))) {
    try {
      const session = await getSession();
      await source.insertClick({
        ...target,
        url,
        userId: session?.userId ?? null,
        createdAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error(`[go] a click was not recorded: ${describeFailure(error)}`);
    }
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: url,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
