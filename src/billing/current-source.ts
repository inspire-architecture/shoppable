import "server-only";
import { readAuthEnv } from "@/auth/env";
import { createServiceSupabase } from "@/auth/server";
import { paymentsEnabled } from "./config";
import type { BillingSource } from "./source";
import { supabaseBillingSource } from "./supabase-source";

/**
 * The billing records, read and written with the service role; null while
 * payments are switched off or the service role is not configured.
 */
export async function getBillingSource(): Promise<BillingSource | null> {
  if (!paymentsEnabled()) {
    return null;
  }
  const env = readAuthEnv();
  const service = env === null ? null : createServiceSupabase(env);
  return service === null ? null : supabaseBillingSource(service);
}

/**
 * The billing records with the switch ignored: for reading what a customer
 * already bought, which stays theirs while selling is paused. Null without
 * the service role. Anything that sells, charges or refunds uses
 * `getBillingSource` instead.
 */
export async function getBillingRecords(): Promise<BillingSource | null> {
  const env = readAuthEnv();
  const service = env === null ? null : createServiceSupabase(env);
  return service === null ? null : supabaseBillingSource(service);
}
