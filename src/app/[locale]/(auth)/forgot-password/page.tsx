import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isAuthAvailable } from "@/auth/env";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) {
    return {};
  }
  const { forgot } = getDictionary(locale).auth;
  return { title: forgot.title, description: forgot.description, robots: { index: false } };
}

// Rendered for each request, like the other sign-in pages: whether sign-in is
// configured is a matter of the running server, not of the build.
export const dynamic = "force-dynamic";

export default async function ForgotPasswordPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  const { auth: t } = getDictionary(locale);
  const configured = isAuthAvailable();

  return (
    <AuthShell
      locale={locale}
      heading={t.forgot.heading}
      lead={t.forgot.lead}
      configured={configured}
      below={
        <p>
          <Link href={`/${locale}/sign-in`} className="link font-semibold">
            {t.forgot.back}
          </Link>
        </p>
      }
    >
      <ForgotPasswordForm
        locale={locale}
        disabled={!configured}
        labels={{
          email: t.email,
          pending: t.pending,
          submit: t.forgot.submit,
          sentTitle: t.forgot.sentTitle,
          sentBody: t.forgot.sentBody,
          sentHelp: t.forgot.sentHelp,
          back: t.forgot.back,
        }}
      />
    </AuthShell>
  );
}
