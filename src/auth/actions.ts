"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { siteConfig } from "@/config/site";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale, type Locale } from "@/i18n/locales";
import { RETURN_COOKIE, returnCookieOptions } from "./cookies";
import { type FormState, MIN_PASSWORD_LENGTH } from "./form-state";
import { safeReturnPath } from "./return-path";
import { getAuthGateway } from "./server";

// Every change to a session goes through one of these server actions (or the
// routes under /auth). Next.js only accepts a server action from this site's
// own origin, and the session cookies are SameSite=Lax, so another site cannot
// send these forms for a visitor.

/** The auth service hashes with bcrypt, which reads 72 bytes and no more. */
const MAX_PASSWORD_LENGTH = 72;

function text(data: FormData, name: string): string {
  const value = data.get(name);
  return typeof value === "string" ? value : "";
}

function localeOf(data: FormData): Locale {
  const value = text(data, "locale");
  return isLocale(value) ? value : siteConfig.defaultLocale;
}

function callbackUrl(): string {
  return `${siteConfig.url}/auth/callback`;
}

function failure(message: string | null, fields: Record<string, string>, email?: string): FormState {
  return { status: "error", message, fields, values: email === undefined ? {} : { email } };
}

const done: FormState = { status: "done", message: null, fields: {}, values: {} };

type Copy = ReturnType<typeof getDictionary>["auth"];

/** The email as typed and, when it is one, as the auth service will get it. */
function readEmail(data: FormData, t: Copy): { typed: string; email: string | null; problem: string | null } {
  const typed = text(data, "email").trim().slice(0, 254);
  if (typed === "") {
    return { typed, email: null, problem: t.errors.emailRequired };
  }
  const parsed = z.email().max(254).safeParse(typed.toLowerCase());
  return parsed.success
    ? { typed, email: parsed.data, problem: null }
    : { typed, email: null, problem: t.errors.emailInvalid };
}

function newPasswordProblem(password: string, t: Copy): string | null {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return t.errors.passwordShort;
  }
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_LENGTH) {
    return t.errors.passwordLong;
  }
  return null;
}

async function rememberReturnPath(returnTo: string): Promise<void> {
  const store = await cookies();
  store.set(RETURN_COOKIE, returnTo, returnCookieOptions());
}

export async function signInAction(_previous: FormState, data: FormData): Promise<FormState> {
  const t = getDictionary(localeOf(data)).auth;
  const gateway = await getAuthGateway();
  if (gateway === null) {
    return failure(t.errors.notConfigured, {});
  }

  const { typed, email, problem } = readEmail(data, t);
  const password = text(data, "password");
  const fields: Record<string, string> = {};
  if (problem !== null) {
    fields.email = problem;
  }
  if (password === "") {
    fields.password = t.errors.passwordRequired;
  }
  if (email === null || Object.keys(fields).length > 0) {
    return failure(null, fields, typed);
  }

  const result = await gateway.signInWithPassword(email, password);
  if (result === "ok") {
    redirect(safeReturnPath(text(data, "returnTo"), localeOf(data)));
  }
  if (result === "rate-limited") {
    return failure(t.signIn.rateLimited, {}, typed);
  }
  if (result === "unavailable") {
    return failure(t.errors.unavailable, {}, typed);
  }
  // One message for a wrong password, an unknown address and an unconfirmed one.
  return failure(t.signIn.rejected, {}, typed);
}

export async function signUpAction(_previous: FormState, data: FormData): Promise<FormState> {
  const t = getDictionary(localeOf(data)).auth;
  const gateway = await getAuthGateway();
  if (gateway === null) {
    return failure(t.errors.notConfigured, {});
  }

  const { typed, email, problem } = readEmail(data, t);
  const password = text(data, "password");
  const fields: Record<string, string> = {};
  if (problem !== null) {
    fields.email = problem;
  }
  const passwordProblem = newPasswordProblem(password, t);
  if (passwordProblem !== null) {
    fields.password = passwordProblem;
  }
  if (email === null || Object.keys(fields).length > 0) {
    return failure(null, fields, typed);
  }

  const returnTo = safeReturnPath(text(data, "returnTo"), localeOf(data));
  await rememberReturnPath(returnTo);
  const result = await gateway.signUp({ email, password, redirectTo: callbackUrl() });
  if (result === "signed-in") {
    redirect(returnTo);
  }
  if (result === "weak-password") {
    return failure(null, { password: t.errors.weakPassword }, typed);
  }
  if (result === "unavailable") {
    return failure(t.errors.unavailable, {}, typed);
  }
  // The same answer whether or not the address already has an account.
  return done;
}

export async function forgotPasswordAction(_previous: FormState, data: FormData): Promise<FormState> {
  const t = getDictionary(localeOf(data)).auth;
  const gateway = await getAuthGateway();
  if (gateway === null) {
    return failure(t.errors.notConfigured, {});
  }

  const { typed, email, problem } = readEmail(data, t);
  if (email === null) {
    return failure(null, { email: problem ?? t.errors.emailInvalid }, typed);
  }

  const result = await gateway.requestPasswordReset(email, callbackUrl());
  if (result === "unavailable") {
    return failure(t.errors.unavailable, {}, typed);
  }
  // The same answer whether or not an account uses the address.
  return done;
}

export async function resetPasswordAction(_previous: FormState, data: FormData): Promise<FormState> {
  const t = getDictionary(localeOf(data)).auth;
  const gateway = await getAuthGateway();
  if (gateway === null) {
    return failure(t.errors.notConfigured, {});
  }
  // The password that changes is the one of the session, which the link from
  // the email opened. The form carries no user id and none would be read.
  if ((await gateway.getUser()) === null) {
    return failure(t.reset.expiredBody, {});
  }

  const password = text(data, "password");
  const passwordProblem = newPasswordProblem(password, t);
  if (passwordProblem !== null) {
    return failure(null, { password: passwordProblem });
  }
  if (text(data, "repeat") !== password) {
    return failure(null, { repeat: t.errors.passwordMismatch });
  }

  const result = await gateway.updatePassword(password);
  switch (result) {
    case "ok":
      return done;
    case "weak-password":
      return failure(null, { password: t.errors.weakPassword });
    case "same-password":
      return failure(null, { password: t.reset.samePassword });
    case "unavailable":
      return failure(t.errors.unavailable, {});
    default:
      return failure(t.reset.expiredBody, {});
  }
}

/** Starts sign-in with Google: off to the auth service, back to /auth/callback. */
export async function googleSignInAction(data: FormData): Promise<void> {
  const locale = localeOf(data);
  const signIn = `/${locale}/sign-in?notice=google`;
  const gateway = await getAuthGateway();
  if (gateway === null) {
    redirect(signIn);
  }

  const returnTo = safeReturnPath(text(data, "returnTo"), locale);
  const url = await gateway.googleSignInUrl(callbackUrl());
  if (url === null) {
    redirect(`${signIn}&returnTo=${encodeURIComponent(returnTo)}`);
  }
  await rememberReturnPath(returnTo);
  redirect(url);
}
