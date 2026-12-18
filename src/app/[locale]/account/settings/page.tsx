import { paymentsEnabled } from "@/billing/config";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isAuthAvailable } from "@/auth/env";
import { requireUser } from "@/auth/session";
import { AccountShell } from "@/components/account/account-shell";
import { DeleteAccountForm } from "@/components/account/delete-account-form";
import { AccountNotConfigured } from "@/components/account/not-configured";
import { ProfileForm } from "@/components/account/profile-form";
import { getProfile } from "@/designs/store";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";

type Props = { params: Promise<{ locale: string }> };

// Rendered for each request: it shows the signed-in user's own data.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) {
    return {};
  }
  const { settings } = getDictionary(locale).account;
  return { title: settings.title, description: settings.description, robots: { index: false } };
}

/** Settings: the profile, how the user signs in, and deleting the account. */
export default async function SettingsPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  if (!isAuthAvailable()) {
    return <AccountNotConfigured locale={locale} />;
  }
  const session = await requireUser(`/${locale}/account/settings`);
  const profile = await getProfile(session.userId);
  const { settings: t } = getDictionary(locale).account;

  return (
    <AccountShell paidTabs={paymentsEnabled()} locale={locale} current="settings" heading={t.heading} lead={t.lead}>
      <div className="grid gap-x-6 gap-y-6 lg:grid-cols-12 lg:items-start">
        <section aria-labelledby="profile-title" className="card p-6 sm:p-8 lg:col-span-7">
          <h2 id="profile-title" className="t-h3">
            {t.profileTitle}
          </h2>
          <div className="mt-6">
            <ProfileForm
              locale={locale}
              displayName={profile.displayName ?? session.name ?? ""}
              market={profile.market}
              labels={{
                name: t.name,
                nameHint: t.nameHint,
                market: t.market,
                marketHint: t.marketHint,
                markets: t.markets,
                save: t.save,
                pending: t.pending,
              }}
            />
          </div>
        </section>

        <div className="grid gap-6 lg:col-span-5">
          <section aria-labelledby="sign-in-title" className="card p-6 sm:p-8">
            <h2 id="sign-in-title" className="t-h3">
              {t.signInTitle}
            </h2>
            <dl className="mt-6 grid gap-5">
              <div>
                <dt className="t-small text-faint">{t.email}</dt>
                <dd className="mt-0.5 font-semibold [overflow-wrap:anywhere]">{session.email}</dd>
                <dd className="t-small mt-1 text-muted">{t.emailNote}</dd>
              </div>
              <div>
                <dt className="t-small text-faint">{t.password}</dt>
                <dd className="t-small mt-1 text-muted">{t.passwordNote}</dd>
                <dd className="mt-2">
                  <Link href={`/${locale}/forgot-password`} className="link t-small font-medium">
                    {t.changePassword}
                  </Link>
                </dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="delete-title" className="empty p-6 sm:p-8">
            <h2 id="delete-title" className="t-h3">
              {t.deleteTitle}
            </h2>
            <p className="mt-3 text-muted">{t.deleteBody}</p>
            <div className="mt-6">
              <DeleteAccountForm
                locale={locale}
                labels={{
                  deleteConfirmLabel: t.deleteConfirmLabel,
                  deleteSubmit: t.deleteSubmit,
                  pending: t.pending,
                }}
              />
            </div>
          </section>
        </div>
      </div>
    </AccountShell>
  );
}
