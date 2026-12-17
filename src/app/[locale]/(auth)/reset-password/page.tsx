import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isAuthAvailable } from "@/auth/env";
import { getSession } from "@/auth/session";
import { AuthShell } from "@/components/auth/auth-shell";
import { Notice } from "@/components/auth/notice";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { PillButton } from "@/components/ui/pill-button";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) {
    return {};
  }
  const { reset } = getDictionary(locale).auth;
  return { title: reset.title, description: reset.description, robots: { index: false } };
}

// Whether sign-in is configured is a matter of the running server, not of
// the build, so the page is never prerendered.
export const dynamic = "force-dynamic";

/**
 * The page a password link from an email leads to. The link has already been
 * turned into a session by /auth/callback; the new password is saved for that
 * session. Opened without one, the page explains that the link has run out.
 */
export default async function ResetPasswordPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  const { auth: t } = getDictionary(locale);
  const configured = isAuthAvailable();
  const signedIn = configured && (await getSession()) !== null;

  return (
    <AuthShell locale={locale} heading={t.reset.heading} lead={t.reset.lead} configured={configured}>
      {configured && !signedIn ? (
        <>
          <Notice title={t.reset.expiredTitle}>{t.reset.expiredBody}</Notice>
          <PillButton href={`/${locale}/forgot-password`} className="w-full">
            {t.reset.requestNew}
          </PillButton>
        </>
      ) : (
        <ResetPasswordForm
          locale={locale}
          disabled={!configured}
          labels={{
            passwordHint: t.passwordHint,
            pending: t.pending,
            newPassword: t.reset.newPassword,
            repeat: t.reset.repeat,
            submit: t.reset.submit,
            doneTitle: t.reset.doneTitle,
            doneBody: t.reset.doneBody,
            toAccount: t.reset.toAccount,
          }}
        />
      )}
    </AuthShell>
  );
}
