import { isConnected, readAgentEnv } from "@/agent/config";

// The keys are read when a request comes in, not when the site is built.
export const dynamic = "force-dynamic";

/**
 * Whether the agents can run. The workspace asks this before it shows the
 * composer. The answer is one boolean and never says which key is missing.
 */
export function GET(): Response {
  return Response.json(
    { connected: isConnected(readAgentEnv()) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
