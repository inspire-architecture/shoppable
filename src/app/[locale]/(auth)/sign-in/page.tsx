import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isAuthAvailable } from "@/auth/env";
import { safeReturnPath } from "@/auth/return-path";
import { getSession } from "@/auth/session";
import { AuthShell } from "@/components/auth/auth-shell";
import { GoogleButton } from "@/components/auth/google-button";
import { Notice } from "@/components/auth/notice";
import { SignInForm } from "@/components/auth/sign-in-form";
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
  const { signIn } = getDictionary(locale).auth;
  return { title: signIn.title, description: signIn.description, robots: { index: false } };
}

export default async function SignInPage({ params, searchParams }: Props) {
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
  const noticeKey = first(query.notice);
  const notice =
    noticeKey !== null && Object.hasOwn(t.notices, noticeKey)
      ? t.notices[noticeKey as keyof typeof t.notices]
      : null;
  const carry = `?returnTo=${encodeURIComponent(returnTo)}`;

  return (
    <AuthShell
      locale={locale}
      heading={t.signIn.heading}
      lead={t.signIn.lead}
      configured={configured}
      below={
        <p>
          {t.signIn.noAccount}{" "}
          <Link href={`/${locale}/sign-up${carry}`} className="link font-semibold">
            {t.signIn.create}
          </Link>
        </p>
      }
    >
      {notice ? <Notice role="status">{notice}</Notice> : null}
      <GoogleButton
        locale={locale}
        returnTo={returnTo}
        label={t.google}
        pendingLabel={t.pending}
        disabled={!configured}
      />
      <p className="form-divider">{t.or}</p>
      <SignInForm
        locale={locale}
        returnTo={returnTo}
        disabled={!configured}
        labels={{
          email: t.email,
          password: t.password,
          pending: t.pending,
          submit: t.signIn.submit,
          forgot: t.signIn.forgot,
        }}
      />
    </AuthShell>
  );
}
