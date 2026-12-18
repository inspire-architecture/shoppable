import { z } from "zod";
import { isSameOrigin } from "@/auth/same-origin";
import { getSession } from "@/auth/session";
import { readPaymentsEnv } from "@/billing/config";
import { CONSENT_VERSION } from "@/billing/consent";
import { getPaymentGateway } from "@/billing/current-gateway";
import { getBillingSource } from "@/billing/current-source";
import { offersFor } from "@/billing/offers";
import { PACKAGE_CODES, PACKAGE_NAMES } from "@/billing/packages";
import { json, readRequest } from "@/budget/request";
import { liveMarkets } from "@/catalog/live-markets";
import { siteConfig } from "@/config/site";
import { MARKETS } from "@/designs/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Stripe wants a session to stay open for at least 30 minutes from when it
// receives the request; a minute more leaves room for the round trip.
const SESSION_MINUTES = 31;

// The browser names a package and a market, and nothing about money: the
// currency follows from the market and the amount from the price table.
const schema = z.strictObject({
  package: z.enum(PACKAGE_CODES as [string, ...string[]]),
  market: z.enum(MARKETS as [string, ...string[]]),
  designId: z.uuid().optional(),
  consent: z.literal(true),
  locale: z.enum(["en", "de"]),
});

export async function POST(request: Request): Promise<Response> {
  const source = await getBillingSource();
  const gateway = source === null ? null : getPaymentGateway();
  if (source === null || gateway === null) {
    return json({ error: "payments-off" }, 503);
  }
  if (!isSameOrigin(request)) {
    return json({ error: "forbidden" }, 403);
  }
  const session = await getSession();
  if (session === null || !session.emailConfirmed) {
    return json({ error: "sign-in" }, 401);
  }
  const read = await readRequest(request, schema);
  if ("response" in read) {
    return read.response;
  }
  const { data } = read;

  const offer = offersFor(data.market as (typeof MARKETS)[number], await source.listPrices(), liveMarkets()).find(
    (o) => o.code === data.package,
  );
  if (offer === undefined) {
    return json({ error: "not-on-sale" }, 409);
  }
  if (data.designId !== undefined && !(await source.isOwnPreview(session.userId, data.designId))) {
    return json({ error: "design-not-found" }, 404);
  }

  const now = new Date();
  const order = await source.createOrder({
    userId: session.userId,
    customerEmail: session.email,
    packageCode: offer.code,
    currency: offer.currency,
    locale: data.locale,
    amountMinor: offer.amountMinor,
    designId: data.designId ?? null,
    consentAt: now.toISOString(),
    consentVersion: CONSENT_VERSION,
  });

  const site = `${siteConfig.url}/${data.locale}`;
  let checkout: { id: string; url: string };
  try {
    checkout = await gateway.createCheckoutSession({
      orderId: order.id,
      customerEmail: session.email,
      packageName: PACKAGE_NAMES[offer.code],
      amountMinor: offer.amountMinor,
      currency: offer.currency,
      successUrl: `${site}/account/orders/${order.id}?checkout=done`,
      cancelUrl: `${site}/pricing?checkout=cancelled`,
      automaticTax: readPaymentsEnv()?.automaticTax ?? false,
      expiresAt: new Date(now.getTime() + SESSION_MINUTES * 60_000),
    });
  } catch {
    // No session was opened, so Stripe will never say the order expired:
    // close it here, or it would show as pending for good.
    console.error(`[billing] checkout for order ${order.id} could not be opened`);
    await source.markOrder(order.id, "expired").catch(() => false);
    return json({ error: "checkout-unavailable" }, 502);
  }
  await source.setOrderSession(order.id, checkout.id);
  return json({ url: checkout.url });
}
