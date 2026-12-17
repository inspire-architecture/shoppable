import { paymentsEnabled } from "@/billing/config";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isAuthAvailable } from "@/auth/env";
import { requireUser } from "@/auth/session";
import { AccountShell } from "@/components/account/account-shell";
import { HistoryCard } from "@/components/account/history-card";
import { AccountNotConfigured } from "@/components/account/not-configured";
import { Notice } from "@/components/auth/notice";
import { PillButton } from "@/components/ui/pill-button";
import { DESIGNS_PER_PAGE, listDesigns, parseCursor } from "@/designs/store";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

// Rendered for each request: it shows the signed-in user's own data.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Pick<Props, "params">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) {
    return {};
  }
  const { designs } = getDictionary(locale).account;
  return { title: designs.title, description: designs.description, robots: { index: false } };
}

function first(value: string | string[] | undefined): string | null {
  const one = Array.isArray(value) ? value[0] : value;
  return typeof one === "string" ? one : null;
}

/** The history: every design the user has made, newest first, twelve to a page. */
export default async function DesignsPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  if (!isAuthAvailable()) {
    return <AccountNotConfigured locale={locale} />;
  }
  const base = `/${locale}/account/designs`;
  const session = await requireUser(base);

  const { account: t } = getDictionary(locale);
  const query = await searchParams;
  const before = parseCursor(first(query.before));
  const page = await listDesigns(session.userId, { limit: DESIGNS_PER_PAGE, before });
  const noticeKey = first(query.notice);
  const notice =
    noticeKey === "deleted" ? t.designs.deleted : noticeKey === "delete-failed" ? t.designs.deleteFailed : null;

  return (
    <AccountShell paidTabs={paymentsEnabled()} locale={locale} current="designs" heading={t.designs.heading} lead={t.designs.lead}>
      {notice ? (
        <div className="mb-8 max-w-[46rem]">
          <Notice plain role="status">
            {notice}
          </Notice>
        </div>
      ) : null}

      {page.designs.length > 0 ? (
        <ul aria-label={t.designs.listLabel} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {page.designs.map((design) => (
            <li key={design.id}>
              <HistoryCard design={design} locale={locale} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty p-6 sm:p-12">
          <h2 className="t-h2">{t.designs.emptyTitle}</h2>
          <p className="t-lead mt-5 max-w-prose-text">{t.designs.emptyBody}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <PillButton href={`/${locale}/tools`} arrow>
              {t.designs.emptyCta}
            </PillButton>
            <PillButton href={`/${locale}/explore`} variant="ghost">
              {t.designs.emptyExamples}
            </PillButton>
          </div>
        </div>
      )}

      {before !== null || page.next !== null ? (
        <nav aria-label={t.designs.title} className="mt-10 flex flex-wrap gap-3">
          {before !== null ? (
            <PillButton href={base} variant="ghost">
              {t.designs.newest}
            </PillButton>
          ) : null}
          {page.next !== null ? (
            <PillButton href={`${base}?before=${encodeURIComponent(page.next)}`} variant="ghost" arrow>
              {t.designs.older}
            </PillButton>
          ) : null}
        </nav>
      ) : null}
    </AccountShell>
  );
}
