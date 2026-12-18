import Stripe from "stripe";
import { InvalidSignature, toBillingEvent, type CheckoutInput, type PaymentGateway } from "./gateway";

const FAKE_SECRET = "whsec_fake_gateway";

export type FakeGateway = PaymentGateway & {
  checkouts: CheckoutInput[];
  refunds: { paymentIntent: string; idempotencyKey: string }[];
  /** A body and the signature header Stripe would send with it. */
  event(json: string): { body: string; signature: string };
  /** Make the next calls fail, as Stripe being unreachable would. */
  failWith: Error | null;
};

/** A gateway for tests: records what it was asked and checks signatures like Stripe. */
export function fakeGateway(): FakeGateway {
  const gateway: FakeGateway = {
    checkouts: [],
    refunds: [],
    failWith: null,
    async createCheckoutSession(input) {
      if (gateway.failWith) throw gateway.failWith;
      gateway.checkouts.push(input);
      const id = `cs_test_${gateway.checkouts.length}`;
      return { id, url: `https://checkout.stripe.com/c/pay/${id}` };
    },
    async createRefund(refund) {
      if (gateway.failWith) throw gateway.failWith;
      gateway.refunds.push(refund);
    },
    async verifyEvent(rawBody, signature) {
      if (!signature) throw new InvalidSignature();
      let event: unknown;
      try {
        event = await Stripe.webhooks.constructEventAsync(rawBody, signature, FAKE_SECRET);
      } catch {
        throw new InvalidSignature();
      }
      return toBillingEvent(event);
    },
    event(json) {
      return { body: json, signature: Stripe.webhooks.generateTestHeaderString({ payload: json, secret: FAKE_SECRET }) };
    },
  };
  return gateway;
}
