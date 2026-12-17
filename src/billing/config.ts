import { readAuthEnv } from "@/auth/env";

// The switch for paid packages. Off by default: with it off, nothing a
// visitor sees changes. On only when PAYMENTS_ENABLED is exactly "1", the
// Stripe keys have the right shape, and the server can use the service role.

type Env = Record<string, string | undefined>;

export type PaymentsEnv = {
  stripeKey: string;
  webhookSecret: string;
  /** Ask Stripe to calculate tax (STRIPE_AUTOMATIC_TAX=1). */
  automaticTax: boolean;
  /** A live key: real money. Accepted only with PAYMENTS_ALLOW_LIVE=1. */
  live: boolean;
};

const TEST_KEY = /^(sk|rk)_test_\S+$/;
const LIVE_KEY = /^(sk|rk)_live_\S+$/;
const WEBHOOK_SECRET = /^whsec_\S+$/;

/** The Stripe settings while payments are switched on and valid, else null. */
export function readPaymentsEnv(env: Env = process.env): PaymentsEnv | null {
  if (env.PAYMENTS_ENABLED?.trim() !== "1") {
    return null;
  }
  const stripeKey = env.STRIPE_SECRET_KEY?.trim() ?? "";
  const webhookSecret = env.STRIPE_WEBHOOK_SECRET?.trim() ?? "";
  const live = LIVE_KEY.test(stripeKey);
  if (!(TEST_KEY.test(stripeKey) || (live && env.PAYMENTS_ALLOW_LIVE?.trim() === "1"))) {
    return null;
  }
  if (!WEBHOOK_SECRET.test(webhookSecret)) {
    return null;
  }
  return { stripeKey, webhookSecret, automaticTax: env.STRIPE_AUTOMATIC_TAX?.trim() === "1", live };
}

/** Whether paid packages are on: the switch, valid Stripe env and a service role. */
export function paymentsEnabled(env: Env = process.env): boolean {
  return readPaymentsEnv(env) !== null && Boolean(readAuthEnv(env)?.serviceRoleKey);
}
