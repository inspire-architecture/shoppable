import type { ReactNode } from "react";
import { requireAdmin } from "@/auth/admin";

// Rendered for each request: who is asking decides whether there is a page.
export const dynamic = "force-dynamic";

/**
 * The gate of the admin panel. Anyone who is not an administrator, signed in
 * or not, gets the site's 404 page, as for an address that does not exist,
 * and nothing under this layout is rendered.
 *
 * A layout is not rendered again when a visitor moves between its pages, so
 * this is not the only check: every page calls `requireAdmin` itself, and
 * every query in src/admin/queries.ts checks the session once more.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return children;
}
