"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/auth/form-state";
import { signInPath } from "@/auth/return-path";
import { getAuthGateway } from "@/auth/server";
import { getSession, type Session } from "@/auth/session";
import { siteConfig } from "@/config/site";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale, type Locale } from "@/i18n/locales";
import { deleteAccount, deleteDesign, updateProfile } from "./store";

// The changes a user can make to their own account. Each action reads the
// user from the server session; a user id in the form would be ignored, and
// none is ever sent. Next.js accepts a server action only from this site's
// own origin.

function text(data: FormData, name: string): string {
  const value = data.get(name);
  return typeof value === "string" ? value : "";
}

function localeOf(data: FormData): Locale {
  const value = text(data, "locale");
  return isLocale(value) ? value : siteConfig.defaultLocale;
}

/** The session, or a redirect to sign-in that comes back to `returnTo`. */
async function sessionOr(returnTo: string): Promise<Session> {
  const session = await getSession();
  if (session === null) {
    redirect(signInPath(returnTo));
  }
  return session;
}

export async function updateProfileAction(_previous: FormState, data: FormData): Promise<FormState> {
  const locale = localeOf(data);
  const t = getDictionary(locale).account.settings;
  const session = await sessionOr(`/${locale}/account/settings`);

  const displayName = text(data, "displayName");
  const market = text(data, "market");
  const values = { displayName, market };
  const result = await updateProfile(session.userId, { displayName, market });
  switch (result) {
    case "ok":
      // The account pages show the profile: have them render again.
      revalidatePath(`/${locale}/account`, "layout");
      return {
        status: "done",
        message: t.saved,
        fields: {},
        values: { displayName: displayName.trim().replace(/\s+/g, " "), market },
      };
    case "name-too-long":
      return { status: "error", message: null, fields: { displayName: t.nameTooLong }, values };
    case "bad-market":
      return { status: "error", message: null, fields: { market: t.badMarket }, values };
    default:
      return { status: "error", message: t.failed, fields: {}, values };
  }
}

export async function deleteDesignAction(data: FormData): Promise<void> {
  const locale = localeOf(data);
  const history = `/${locale}/account/designs`;
  const session = await sessionOr(history);

  const deleted = await deleteDesign(session.userId, text(data, "id"));
  redirect(`${history}?notice=${deleted ? "deleted" : "delete-failed"}`);
}

export async function deleteAccountAction(_previous: FormState, data: FormData): Promise<FormState> {
  const locale = localeOf(data);
  const t = getDictionary(locale).account.settings;
  const session = await sessionOr(`/${locale}/account/settings`);

  // Typing the address is the confirmation. It is compared with the session's.
  const typed = text(data, "confirm").trim().toLowerCase();
  if (typed === "" || typed !== session.email.trim().toLowerCase()) {
    return { status: "error", message: null, fields: { confirm: t.deleteMismatch }, values: {} };
  }

  if (!(await deleteAccount(session.userId))) {
    return { status: "error", message: t.deleteFailed, fields: {}, values: {} };
  }

  try {
    // Clears the session cookies; the user they belonged to is gone.
    const gateway = await getAuthGateway();
    await gateway?.signOut();
  } catch {
    // The cookies of a deleted user sign nobody in.
  }
  redirect(`/${locale}/sign-in?notice=account-deleted`);
}
