import { isConnected, readAgentEnv } from "@/agent/config";
import type { AgentStatus } from "@/agent/status";
import { isAuthAvailable } from "@/auth/env";
import { getSession } from "@/auth/session";
import { checkLimits } from "@/usage/limits";

// The keys and the session are read when a request comes in, not when the
// site is built.
export const dynamic = "force-dynamic";

function answer(status: AgentStatus): Response {
  return Response.json(status, { headers: { "Cache-Control": "private, no-store" } });
}

/**
 * Whether the agents can run, and where this visitor stands with them. The
 * workspace asks this before it shows the message box.
 *
 * `connected` is one boolean and never says which key is missing. `account`
 * says whether the visitor has to sign in or has run into a limit, and
 * `designs` how many of the month's free designs a signed-in user has used.
 * No figure of the site's spending is ever part of the answer.
 */
export async function GET(): Promise<Response> {
  if (!isAuthAvailable()) {
    return answer({ connected: false, account: "not-configured", designs: null });
  }
  const connected = isConnected(readAgentEnv());

  const session = await getSession();
  if (session === null) {
    return answer({ connected, account: "signed-out", designs: null });
  }
  if (!session.emailConfirmed) {
    return answer({ connected, account: "unconfirmed", designs: null });
  }

  const verdict = await checkLimits(session);
  return answer({
    connected,
    account: verdict.allowed ? "ok" : verdict.reason,
    designs: verdict.designs,
  });
}
