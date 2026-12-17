import { readPaymentsEnv } from "@/billing/config";
import { getBillingSource } from "@/billing/current-source";
import { InvalidSignature } from "@/billing/gateway";
import { stripeGateway } from "@/billing/stripe-gateway";
import { handleBillingEvent } from "@/billing/webhook";
import { siteConfig } from "@/config/site";
import { getMailer } from "@/email/mailer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const json = (body: unknown, status: number) => Response.json(body, { status });

// Stripe's webhook. It is the one POST that does not check the origin: the
// signature over the raw body proves it came from Stripe. Nothing is written
// before the signature is verified.
export async function POST(request: Request): Promise<Response> {
  const env = readPaymentsEnv();
  const source = env === null ? null : await getBillingSource();
  if (env === null || source === null) {
    return json({ error: "payments-off" }, 503);
  }

  const rawBody = await request.text();
  let event;
  try {
    event = await stripeGateway(env).verifyEvent(rawBody, request.headers.get("stripe-signature"));
  } catch (error) {
    if (error instanceof InvalidSignature) {
      return json({ error: "bad-signature" }, 400);
    }
    console.error("[billing] a webhook event could not be read");
    return json({ error: "failed" }, 500);
  }

  try {
    await handleBillingEvent(event, { source, mailer: getMailer(), siteUrl: siteConfig.url });
  } catch {
    console.error(`[billing] webhook event ${event.id} (${event.type}) failed; Stripe will retry it`);
    return json({ error: "failed" }, 500);
  }
  return json({ received: true }, 200);
}
