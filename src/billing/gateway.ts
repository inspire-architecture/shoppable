import { z } from "zod";
import type { Currency } from "@/designs/types";

// The payment provider, as the rest of the app sees it. Stripe is the one
// implementation (stripe-gateway.ts); tests use fake-gateway.ts. Nothing
// outside these files reads Stripe's own types.

export type CheckoutInput = {
  orderId: string;
  customerEmail: string;
  packageName: string;
  amountMinor: number;
  currency: Currency;
  successUrl: string;
  cancelUrl: string;
  automaticTax: boolean;
  expiresAt: Date;
};

type CheckoutPaid = {
  id: string;
  orderId: string | null;
  sessionId: string;
  paymentIntent: string | null;
  paid: boolean;
  amountMinor: number;
  /** Upper case, as the orders table stores it. */
  currency: string;
};

export type BillingEvent =
  | (CheckoutPaid & { type: "checkout.completed" })
  | (CheckoutPaid & { type: "checkout.async_succeeded" })
  | { id: string; type: "checkout.expired" | "checkout.async_failed"; orderId: string | null; sessionId: string }
  | { id: string; type: "charge.refunded"; paymentIntent: string; amountRefundedMinor: number }
  | { id: string; type: "dispute.created"; paymentIntent: string }
  /** `won`: the money stays with us (a dispute won, or an inquiry closed without a chargeback). */
  | { id: string; type: "dispute.closed"; paymentIntent: string; won: boolean }
  | { id: string; type: "ignored"; stripeType: string };

export interface PaymentGateway {
  createCheckoutSession(input: CheckoutInput): Promise<{ id: string; url: string }>;
  createRefund(refund: { paymentIntent: string; idempotencyKey: string }): Promise<void>;
  /** Throws InvalidSignature unless the body is signed with the webhook secret. */
  verifyEvent(rawBody: string, signature: string | null): Promise<BillingEvent>;
}

export class InvalidSignature extends Error {
  constructor() {
    super("The webhook signature is not valid.");
    this.name = "InvalidSignature";
  }
}

const envelope = z.object({ id: z.string().min(1), type: z.string(), data: z.object({ object: z.unknown() }) });

/** An id field that Stripe sends either as a string or as the expanded object. */
const ref = z
  .union([z.string().min(1), z.object({ id: z.string().min(1) })])
  .transform((value) => (typeof value === "string" ? value : value.id));

const session = z.object({
  id: z.string().min(1),
  metadata: z.record(z.string(), z.string()).nullish(),
  payment_intent: ref.nullish(),
  payment_status: z.string().nullish(),
  amount_total: z.number().int().nullish(),
  currency: z.string().nullish(),
});

const charge = z.object({ payment_intent: ref, amount_refunded: z.number().int().nonnegative() });
const dispute = z.object({ payment_intent: ref, status: z.string().nullish() });

/**
 * A verified Stripe event, narrowed to what the webhook handler acts on.
 * A type it does not handle, or a known type whose object does not have the
 * expected shape, comes back as "ignored": it is recorded and nothing else.
 */
export function toBillingEvent(raw: unknown): BillingEvent {
  const event = envelope.parse(raw);
  const { id, type } = event;
  const ignored: BillingEvent = { id, type: "ignored", stripeType: type };
  // A type the webhook acts on, in a shape it cannot read: recorded and not
  // acted on, so it must at least be seen. Only the type and the id are logged.
  const unreadable = (): BillingEvent => {
    console.error(`[billing] a ${type} event (${id}) has an unexpected shape and was not acted on`);
    return ignored;
  };
  switch (type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
    case "checkout.session.expired":
    case "checkout.session.async_payment_failed": {
      const parsed = session.safeParse(event.data.object);
      if (!parsed.success) return unreadable();
      const s = parsed.data;
      const orderId = s.metadata?.order_id?.trim() || null;
      if (type === "checkout.session.expired" || type === "checkout.session.async_payment_failed") {
        return {
          id,
          type: type === "checkout.session.expired" ? "checkout.expired" : "checkout.async_failed",
          orderId,
          sessionId: s.id,
        };
      }
      return {
        id,
        type: type === "checkout.session.completed" ? "checkout.completed" : "checkout.async_succeeded",
        orderId,
        sessionId: s.id,
        paymentIntent: s.payment_intent ?? null,
        paid: s.payment_status === "paid",
        amountMinor: s.amount_total ?? 0,
        currency: (s.currency ?? "").toUpperCase(),
      };
    }
    case "charge.refunded": {
      const parsed = charge.safeParse(event.data.object);
      return parsed.success
        ? { id, type: "charge.refunded", paymentIntent: parsed.data.payment_intent, amountRefundedMinor: parsed.data.amount_refunded }
        : unreadable();
    }
    case "charge.dispute.created":
    case "charge.dispute.closed": {
      const parsed = dispute.safeParse(event.data.object);
      if (!parsed.success) return unreadable();
      return type === "charge.dispute.created"
        ? { id, type: "dispute.created", paymentIntent: parsed.data.payment_intent }
        : { id, type: "dispute.closed", paymentIntent: parsed.data.payment_intent, won: parsed.data.status === "won" || parsed.data.status === "warning_closed" };
    }
    default:
      return ignored;
  }
}
