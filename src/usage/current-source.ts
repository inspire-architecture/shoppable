import "server-only";
import { devFakeMode, readAuthEnv } from "@/auth/env";
import { createServiceSupabase } from "@/auth/server";
import { devUsageSource } from "./dev-source";
import type { UsageSource } from "./source";
import { supabaseUsageSource } from "./supabase-source";

/**
 * Where usage, page views and clicks are recorded: the Supabase project,
 * through the service role, or null while sign-in is not configured or the
 * service-role key is missing. In development the fake data source can stand
 * in (see supabase/README.md).
 */
export async function getUsageSource(): Promise<UsageSource | null> {
  const fake = devFakeMode();
  if (fake !== null) {
    return devUsageSource(fake);
  }
  const env = readAuthEnv();
  const service = env === null ? null : createServiceSupabase(env);
  return service === null ? null : supabaseUsageSource(service);
}
