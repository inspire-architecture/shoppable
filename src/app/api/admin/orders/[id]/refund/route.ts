import { openAdmin } from "@/billing/admin-route";
import { getPaymentGateway } from "@/billing/current-gateway";
import type { Order } from "@/billing/source";
import { json } from "@/budget/request";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Whether the order took money that can still be given back. */
function refundable(order: Order): order is Order & { stripePaymentIntent: string } {
  if (order.stripePaymentIntent === null) return false;
  return order.status === "paid" || order.status === "partially_refunded" || order.status === "failed";
}

/**
 * Asks Stripe to refund the whole of an order's payment. Administrators only.
 * The order changes when Stripe's charge.refunded event arrives, not here;
 * the key makes a second press the same refund, not a new one.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const opened = await openAdmin(request);
  if ("response" in opened) return opened.response;
  const { id } = await params;
  const order = UUID.test(id) ? await opened.source.getOrder(id) : null;
  if (order === null) return json({ error: "not-found" }, 404);
  if (!refundable(order)) return json({ error: "not-refundable" }, 409);
  const gateway = getPaymentGateway();
  if (gateway === null) return json({ error: "payments-off" }, 503);
  try {
    await gateway.createRefund({ paymentIntent: order.stripePaymentIntent, idempotencyKey: `refund-${order.id}` });
  } catch (error) {
    console.error(`[admin] a refund was not requested: ${error instanceof Error ? error.name : "unknown"}`);
    return json({ error: "refund-unavailable" }, 502);
  }
  return json({ status: "requested" }, 202);
}
