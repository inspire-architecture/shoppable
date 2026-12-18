import { paymentsEnabled } from "@/billing/config";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isAuthAvailable } from "@/auth/env";
import { requireUser } from "@/auth/session";
import { AccountShell } from "@/components/account/account-shell";
import { HistoryCard } from "@/components/account/history-card";
import { AccountNotConfigured } from "@/components/account/not-configured";
import { Notice } from "@/components/auth/notice";
import { PillButton } from "@/components/ui/pill-button";
import { designsThisMonth, getProfile, listDesigns } from "@/designs/store";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";
import { formatDate } from "@/lib/format";
import { freeDesignsPerMonth, rendersThisMonth } from "@/usage/limits";

type Props = { params: Promise<{ locale: string }> };

// Rendered for each request: it shows the signed-in user's own data.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) {
    return {};
  }
  const { overview } = getDictionary(locale).account;
  return { title: overview.title, description: overview.description, robots: { index: false } };
}

/** The account overview: the profile, this month's designs and the latest ones. */
export default async function AccountPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  if (!isAuthAvailable()) {
    return <AccountNotConfigured locale={locale} />;
  }
  const base = `/${locale}/account`;
  const session = await requireUser(base);

  const dictionary = getDictionary(locale);
  const { account: t } = dictionary;
  const [profile, used, latest] = await Promise.all([
    getProfile(session.userId),
    // The figure the tools count against the allowance: pictures made this
    // month. If it cannot be read, the designs kept this month stand in.
    rendersThisMonth(session.userId).catch(() => designsThisMonth(session.userId)),
    listDesigns(session.userId, { limit: 4, before: null }),
  ]);
  const limit = freeDesignsPerMonth();
  const name = profile.displayName ?? session.name;
  const share = limit > 0 ? Math.min(used / limit, 1) : used > 0 ? 1 : 0;

  return (
    <AccountShell paidTabs={paymentsEnabled()}
      locale={locale}
      current="overview"
      heading={name ? t.overview.greeting(name.replaceAll("*", "")) : t.overview.heading}
      lead={t.overview.lead}
    >
      {session.emailConfirmed ? null : (
        <div className="mb-8 max-w-[46rem]">
          <Notice plain title={t.overview.unconfirmedTitle}>
            {t.overview.unconfirmedBody}
          </Notice>
        </div>
      )}

      <div className="grid gap-x-6 gap-y-6 lg:grid-cols-12 lg:items-start">
        <div className="grid gap-4 lg:col-span-4 lg:gap-6">
          <section aria-labelledby="month-title" className="card p-6 lg:p-8">
            <h2 id="month-title" className="t-label">
              {t.overview.month}
            </h2>
            <p className="t-figure mt-5 text-[2.75rem] leading-none">{t.overview.used(used, limit)}</p>
            <div
              role="img"
              aria-label={t.overview.meterLabel(used, limit)}
              className="meter mt-6"
            >
              <div className="meter-fill" style={{ transform: `scaleX(${share})` }} />
            </div>
            <p className="t-small mt-5 text-muted">{t.overview.monthNote(limit)}</p>
          </section>

          <section aria-labelledby="profile-title" className="card p-6 lg:p-8">
            <h2 id="profile-title" className="t-label">
              {t.overview.profile}
            </h2>
            <dl className="mt-5 grid gap-4">
              <div>
                <dt className="t-small text-faint">{t.overview.name}</dt>
                <dd className={`mt-0.5 font-semibold ${name ? "" : "text-muted"}`}>
                  {name ?? t.overview.noName}
                </dd>
              </div>
              <div>
                <dt className="t-small text-faint">{t.overview.email}</dt>
                <dd className="mt-0.5 font-semibold [overflow-wrap:anywhere]">{session.email}</dd>
              </div>
              <div className="flex flex-wrap gap-x-10 gap-y-4">
                <div>
                  <dt className="t-small text-faint">{t.overview.market}</dt>
                  <dd className="mt-0.5 font-semibold">{dictionary.countries[profile.market]}</dd>
                </div>
                <div>
                  <dt className="t-small text-faint">{t.overview.since}</dt>
                  <dd className="mt-0.5 font-semibold">
                    {formatDate(profile.createdAt.slice(0, 10), locale)}
                  </dd>
                </div>
              </div>
            </dl>
            <p className="mt-6">
              <Link href={`${base}/settings`} className="link t-small font-medium">
                {t.overview.edit}
              </Link>
            </p>
          </section>
        </div>

        <section aria-labelledby="latest-title" className="lg:col-span-8">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <h2 id="latest-title" className="t-h3">
              {t.overview.latest}
            </h2>
            {latest.designs.length > 0 ? (
              <Link href={`${base}/designs`} className="link t-small font-medium">
                {t.overview.all}
              </Link>
            ) : null}
          </div>
          {latest.designs.length > 0 ? (
            <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:gap-6">
              {latest.designs.map((design) => (
                <li key={design.id}>
                  <HistoryCard
                    design={design}
                    locale={locale}
                    sizes="(min-width: 1024px) 30vw, (min-width: 640px) 50vw, 100vw"
                  />
                </li>
              ))}
            </ul>
          ) : (
            <div className="empty mt-5 p-6 sm:p-10">
              <p className="t-h3">{t.designs.emptyTitle}</p>
              <p className="mt-3 max-w-prose-text text-muted">{t.designs.emptyBody}</p>
              <p className="mt-7">
                <PillButton href={`/${locale}/tools`} variant="ghost" arrow>
                  {t.designs.emptyCta}
                </PillButton>
              </p>
            </div>
          )}
        </section>
      </div>
    </AccountShell>
  );
}
