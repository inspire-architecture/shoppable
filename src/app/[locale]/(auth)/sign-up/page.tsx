import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isAuthAvailable } from "@/auth/env";
import { safeReturnPath } from "@/auth/return-path";
import { getSession } from "@/auth/session";
import { AuthShell } from "@/components/auth/auth-shell";
import { GoogleButton } from "@/components/auth/google-button";
import { SignUpForm } from "@/components/auth/sign-up-form";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";
import { type AuthQuery, first } from "../query";

type Props = { params: Promise<{ locale: string }>; searchParams: AuthQuery };

// Rendered for each request: it reads the session and the query string.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) {
    return {};
  }
  const { signUp } = getDictionary(locale).auth;
  return { title: signUp.title, description: signUp.description, robots: { index: false } };
}

export default async function SignUpPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  const query = await searchParams;
  const returnTo = safeReturnPath(first(query.returnTo));
  const configured = isAuthAvailable();
  if (configured && (await getSession()) !== null) {
    redirect(returnTo);
  }

  const { auth: t } = getDictionary(locale);
  const carry = `?returnTo=${encodeURIComponent(returnTo)}`;
  const [beforeTerms, afterTerms] = t.signUp.terms.split("{terms}");
  const [between, afterPrivacy] = (afterTerms ?? "").split("{privacy}");

  return (
    <AuthShell
      locale={locale}
      heading={t.signUp.heading}
      lead={t.signUp.lead}
      configured={configured}
      below={
        <>
          <p>
            {t.signUp.haveAccount}{" "}
            <Link href={`/${locale}/sign-in${carry}`} className="link font-semibold">
              {t.signUp.signIn}
            </Link>
          </p>
          <p className="mt-4 text-faint">
            {beforeTerms}
            <Link href={`/${locale}/legal/terms`} className="link">
              {t.signUp.termsLink}
            </Link>
            {between}
            <Link href={`/${locale}/legal/privacy`} className="link">
              {t.signUp.privacyLink}
            </Link>
            {afterPrivacy}
          </p>
        </>
      }
    >
      <SignUpForm
        locale={locale}
        returnTo={returnTo}
        disabled={!configured}
        before={
          <>
            <GoogleButton
              locale={locale}
              returnTo={returnTo}
              label={t.google}
              pendingLabel={t.pending}
              disabled={!configured}
            />
            <p className="form-divider">{t.or}</p>
          </>
        }
        labels={{
          email: t.email,
          password: t.password,
          passwordHint: t.passwordHint,
          pending: t.pending,
          submit: t.signUp.submit,
          sentTitle: t.signUp.sentTitle,
          sentBody: t.signUp.sentBody,
          sentHelp: t.signUp.sentHelp,
          signIn: t.signUp.signIn,
          forgot: t.signIn.forgot,
        }}
      />
    </AuthShell>
  );
}
