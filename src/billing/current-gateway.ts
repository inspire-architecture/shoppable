import "server-only";
import { readPaymentsEnv } from "./config";
import type { PaymentGateway } from "./gateway";
import { stripeGateway } from "./stripe-gateway";

/** Stripe, with the configured key; null while payments are switched off. */
export function getPaymentGateway(): PaymentGateway | null {
  const env = readPaymentsEnv();
  return env === null ? null : stripeGateway(env);
}
