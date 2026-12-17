import Stripe from "stripe";
import type { PaymentsEnv } from "./config";
import { InvalidSignature, toBillingEvent, type PaymentGateway } from "./gateway";

/**
 * Stripe Checkout and refunds over the SDK, with the API version the SDK
 * ships with. `fetchFn` is the transport: tests pass one that never reaches
 * Stripe.
 */
export function stripeGateway(env: PaymentsEnv, fetchFn: typeof fetch = fetch): PaymentGateway {
  const stripe = new Stripe(env.stripeKey, {
    httpClient: Stripe.createFetchHttpClient(fetchFn),
    maxNetworkRetries: 2,
  });
  return {
    async createCheckoutSession(input) {
      const session = await stripe.checkout.sessions.create(
        {
          mode: "payment",
          line_items: [
            {
              quantity: 1,
              price_data: {
                currency: input.currency.toLowerCase(),
                unit_amount: input.amountMinor,
                tax_behavior: "inclusive",
                product_data: { name: input.packageName },
              },
            },
          ],
          client_reference_id: input.orderId,
          metadata: { order_id: input.orderId },
          customer_email: input.customerEmail,
          success_url: input.successUrl,
          cancel_url: input.cancelUrl,
          expires_at: Math.floor(input.expiresAt.getTime() / 1000),
          ...(input.automaticTax ? { automatic_tax: { enabled: true } } : {}),
        },
        { idempotencyKey: `checkout-${input.orderId}` },
      );
      if (!session.url) {
        throw new Error("Stripe returned a checkout session without a URL.");
      }
      return { id: session.id, url: session.url };
    },
    async createRefund({ paymentIntent, idempotencyKey }) {
      await stripe.refunds.create({ payment_intent: paymentIntent }, { idempotencyKey });
    },
    async verifyEvent(rawBody, signature) {
      if (!signature) throw new InvalidSignature();
      let event: unknown;
      try {
        event = await stripe.webhooks.constructEventAsync(rawBody, signature, env.webhookSecret);
      } catch {
        throw new InvalidSignature();
      }
      return toBillingEvent(event);
    },
  };
}
