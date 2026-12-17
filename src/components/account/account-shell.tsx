import Link from "next/link";
import type { ReactNode } from "react";
import { EmphasisText } from "@/components/ui/emphasis";
import { SectionLabel } from "@/components/ui/section-label";
import { getBillingCopy } from "@/i18n/dictionaries/billing";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";

export type AccountTab = "overview" | "designs" | "settings" | "orders" | "projects";

/**
 * The frame of the account pages: the label, the heading with a lead, and a
 * row of links to the three pages, with the current one marked.
 */
export function AccountShell({
  locale,
  current,
  heading,
  lead,
  aside,
  paidTabs = false,
  children,
}: {
  locale: Locale;
  current: AccountTab;
  /** May mark one phrase for emphasis with asterisks. */
  heading: string;
  lead: string;
  /** Sits beside the heading from 1024px: a figure, a fact. */
  aside?: ReactNode;
  /** Adds the orders and projects tabs; set only while payments are switched on. */
  paidTabs?: boolean;
  children: ReactNode;
}) {
  const { account: t } = getDictionary(locale);
  const base = `/${locale}/account`;
  const tabs: { id: AccountTab; href: string; label: string }[] = [
    { id: "overview", href: base, label: t.tabs.overview },
    { id: "designs", href: `${base}/designs`, label: t.tabs.designs },
    { id: "settings", href: `${base}/settings`, label: t.tabs.settings },
  ];
  if (paidTabs) {
    const billing = getBillingCopy(locale).tabs;
    tabs.splice(
      2,
      0,
      { id: "orders", href: `${base}/orders`, label: billing.orders },
      { id: "projects", href: `${base}/projects`, label: billing.projects },
    );
  }

  return (
    <div className="container-page pt-12 pb-20 lg:pt-20 lg:pb-32">
      <header className="grid gap-x-8 gap-y-8 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-8">
          <SectionLabel>{t.label}</SectionLabel>
          <h1 className="t-title mt-5">
            <EmphasisText text={heading} />
          </h1>
          <p className="t-lead mt-6 max-w-prose-text">{lead}</p>
        </div>
        {aside ? <div className="lg:col-span-4 lg:justify-self-end">{aside}</div> : null}
      </header>

      <nav aria-label={t.tabs.label} className="mt-10 border-b border-line pb-6 lg:mt-12">
        <ul className="account-tabs">
          {tabs.map((tab) => (
            <li key={tab.id}>
              <Link
                href={tab.href}
                className="account-tab"
                aria-current={tab.id === current ? "page" : undefined}
              >
                {tab.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-10 lg:mt-12">{children}</div>
    </div>
  );
}
