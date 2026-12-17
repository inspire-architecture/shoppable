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
