import "server-only";
import { devFakeMode, readAuthEnv } from "@/auth/env";
import { createServerSupabase, createServiceSupabase } from "@/auth/server";
import { devAccountSource } from "./dev-source";
import type { AccountSource } from "./source";
import { supabaseSource } from "./supabase-source";

/**
 * The data source of this request: the Supabase project, acting as the
 * signed-in visitor, or null while accounts are not configured. In
 * development the fake data source can stand in (see supabase/README.md).
 */
export async function getAccountSource(): Promise<AccountSource | null> {
  const fake = devFakeMode();
  if (fake !== null) {
    return devAccountSource(fake);
  }
  const env = readAuthEnv();
  if (env === null) {
    return null;
  }
  return supabaseSource(await createServerSupabase(env), createServiceSupabase(env));
}
