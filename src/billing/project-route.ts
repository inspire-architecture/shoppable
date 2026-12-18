import "server-only";
import { isSameOrigin } from "@/auth/same-origin";
import { getSession, type Session } from "@/auth/session";
import { json } from "@/budget/request";
import { getBillingSource } from "./current-source";
import type { BillingSource, Project } from "./source";

/**
 * The checks every project route makes, in order: payments on (503), the
 * request from this site for a change (403), a signed-in user (401), and the
 * user's own project (404, the same answer as for a project that does not exist).
 */
export async function openProject(
  request: Request,
  projectId: string,
  options: { change: boolean },
): Promise<{ source: BillingSource; session: Session; project: Project } | { response: Response }> {
  const source = await getBillingSource();
  if (source === null) {
    return { response: json({ error: "payments-off" }, 503) };
  }
  if (options.change && !isSameOrigin(request)) {
    return { response: json({ error: "forbidden" }, 403) };
  }
  const session = await getSession();
  if (session === null) {
    return { response: json({ error: "sign-in" }, 401) };
  }
  const project = /^[0-9a-f-]{36}$/i.test(projectId) ? await source.getProject(session.userId, projectId) : null;
  if (project === null) {
    return { response: json({ error: "not-found" }, 404) };
  }
  return { source, session, project };
}
