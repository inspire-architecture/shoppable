import { isConnected, readAgentEnv } from "@/agent/config";
import { toActiveProjects } from "@/billing/active-projects";
import type { AgentStatus, StatusProject } from "@/agent/status";
import { getBillingSource } from "@/billing/current-source";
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
/** The user's active projects with what is left of them; null while payments are off. */
async function activeProjects(userId: string): Promise<StatusProject[] | null> {
  const billing = await getBillingSource().catch(() => null);
  if (billing === null) {
    return null;
  }
  const projects = await billing.listProjects(userId).catch(() => []);
  return toActiveProjects(projects);
}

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
  const projects = await activeProjects(session.userId);
  return answer({
    connected,
    account: verdict.allowed ? "ok" : verdict.reason,
    designs: verdict.designs,
    ...(projects === null ? {} : { projects }),
  });
}
