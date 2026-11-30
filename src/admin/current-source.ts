import "server-only";
import { devFakeMode, readAuthEnv } from "@/auth/env";
import { createServiceSupabase } from "@/auth/server";
import { devAdminSource } from "./dev-source";
import type { AdminSource } from "./source";
import { supabaseAdminSource } from "./supabase-source";

/**
 * Where the admin panel reads from: the Supabase project through the service
 * role, or null while the project or its service-role key is not configured.
 * In development the fake data source can stand in; a production build never
 * uses it (see devFakeMode).
 */
export function getAdminSource(): AdminSource | null {
  const fake = devFakeMode();
  if (fake === "admin" || fake === "admin-billing") {
    return devAdminSource(fake);
  }
  if (fake !== null) {
    // Another mode of the fake: there is no project to read from.
    return null;
  }
  const env = readAuthEnv();
  const service = env === null ? null : createServiceSupabase(env);
  return service === null ? null : supabaseAdminSource(service);
}

/** Whether the figures on screen are the development fake's, to say so on the page. */
export function isSampleData(): boolean {
  return devFakeMode() !== null;
}
