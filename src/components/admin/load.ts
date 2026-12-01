import "server-only";
import type { Metadata } from "next";
import { redirect, unstable_rethrow } from "next/navigation";
import { AdminUnavailable } from "@/admin/queries";
import { describeFailure } from "@/agent/log";
import { isAdmin } from "@/auth/admin";
import { getSession } from "@/auth/session";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale, type Locale } from "@/i18n/locales";
import type { AdminSection } from "./admin-shell";

export type Loaded<T> = { ok: true; data: T } | { ok: false; reason: "failed" | "not-configured" };

/**
 * Runs one of the admin queries for a page. The 404 a query answers to anyone
 * who is not an administrator passes straight through. Any other failure is
 * logged by its kind and becomes a notice on the page: no figures at all
 * rather than figures that might be wrong.
 */
export async function load<T>(query: () => Promise<T>): Promise<Loaded<T>> {
  try {
    return { ok: true, data: await query() };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof AdminUnavailable) {
      return { ok: false, reason: "not-configured" };
    }
    console.error(`[admin] figures could not be read: ${describeFailure(error)}`);
    return { ok: false, reason: "failed" };
  }
}

/**
 * The title of an admin page, for an administrator only. Metadata is built
 * apart from the page, so anyone else must get nothing here that the 404 page
 * would not also say.
 */
export async function adminMetadata(locale: string, section: AdminSection | "user"): Promise<Metadata> {
  if (!isLocale(locale) || !isAdmin(await getSession())) {
    return {};
  }
  const { admin } = getDictionary(locale);
  return { title: `${admin[section].title} · ${admin.title}`, robots: { index: false, follow: false } };
}

type Query = Record<string, string | string[] | undefined>;

/**
 * The admin panel is in English only. An administrator who opens one of its
 * pages under another locale is sent to the English address of the same page,
 * with the same query. Call it after `requireAdmin`, so that anyone else has
 * already had the 404 and learns nothing from a redirect.
 */
export async function adminInEnglish(locale: Locale, path: string, query?: Promise<Query>): Promise<void> {
  if (locale === "en") {
    return;
  }
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries((await query) ?? {})) {
    for (const one of Array.isArray(value) ? value : value === undefined ? [] : [value]) {
      search.append(key, one);
    }
  }
  const rest = search.toString();
  redirect(`/en${path}${rest === "" ? "" : `?${rest}`}`);
}
