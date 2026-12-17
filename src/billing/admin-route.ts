import "server-only";
import { isAdmin } from "@/auth/admin";
import { isSameOrigin } from "@/auth/same-origin";
import { getSession, type Session } from "@/auth/session";
import { json } from "@/budget/request";
import { getBillingSource } from "./current-source";
import type { BillingSource } from "./source";

/**
 * The checks every admin billing route makes, in order: the request from this
 * site (403), an administrator (404, as for an address that does not exist),
 * and payments on (503).
 */
export async function openAdmin(
  request: Request,
): Promise<{ source: BillingSource; session: Session } | { response: Response }> {
  if (!isSameOrigin(request)) {
    return { response: json({ error: "forbidden" }, 403) };
  }
  const session = await getSession();
  if (session === null || !isAdmin(session)) {
    return { response: json({ error: "not-found" }, 404) };
  }
  const source = await getBillingSource();
  if (source === null) {
    return { response: json({ error: "payments-off" }, 503) };
  }
  return { source, session };
}
