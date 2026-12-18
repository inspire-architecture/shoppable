import Link from "next/link";
import type { ReactNode } from "react";
import { type DateRange, RANGE_PRESETS, rangeQuery } from "@/admin/range";
import { Notice } from "@/components/auth/notice";
import { Chip } from "@/components/ui/chip";
import { EmphasisText } from "@/components/ui/emphasis";
import { SectionLabel } from "@/components/ui/section-label";
import { paymentsEnabled } from "@/billing/config";
import { adminCopy } from "@/i18n/dictionaries/admin";
import type { Locale } from "@/i18n/locales";
import { formatDay } from "./format";

export const ADMIN_SECTIONS = ["overview", "traffic", "usage", "revenue", "orders", "users", "pricing"] as const;
export type AdminSection = (typeof ADMIN_SECTIONS)[number];

export function adminPath(locale: Locale, section: AdminSection): string {
  return section === "overview" ? `/${locale}/admin` : `/${locale}/admin/${section}`;
}

/**
 * The frame of every admin page: the label, the heading with a lead, the
 * sections as a row of pills (pricing only while payments are on) with the current one marked, and the period.
 * The period is part of the address, and every link here carries it along.
 * A page that does not depend on the period (the users) passes no `range`.
 *
 * This is only the frame. Who may see the page is decided before it is
 * rendered (`requireAdmin` in the layout and in the page), and again by every
 * query the page makes.
 */
export function AdminShell({
  locale,
  section,
  heading,
  lead,
  range,
  sample,
  children,
}: {
  locale: Locale;
  section: AdminSection;
  /** May mark one phrase for emphasis with asterisks. */
  heading: string;
  lead: string;
  /** The chosen period; when given, the period controls are shown. */
  range?: DateRange;
  /** True when the figures are the development fake's: the page says so. */
  sample: boolean;
  children: ReactNode;
}) {
  const t = adminCopy;
  const carry = range ? `?${rangeQuery(range)}` : "";
  const here = adminPath(locale, section);

  return (
    <div className="container-page pt-12 pb-20 lg:pt-16 lg:pb-28">
      <header>
        <div className="flex flex-wrap items-center gap-3">
          <SectionLabel>{t.label}</SectionLabel>
          {sample ? <Chip tone="solid">{t.sample}</Chip> : null}
        </div>
        <h1 className="t-title mt-5">
          <EmphasisText text={heading} />
        </h1>
        <p className="t-lead mt-6 max-w-prose-text">{lead}</p>
      </header>

      {sample ? (
        <div className="mt-8 max-w-[46rem]">
          <Notice plain>{t.sampleNote}</Notice>
        </div>
      ) : null}

      <nav aria-label={t.nav.label} className="mt-10 border-b border-line pb-6">
        <ul className="account-tabs">
          {ADMIN_SECTIONS.filter((name) => name !== "pricing" || paymentsEnabled()).map((name) => (
            <li key={name}>
              <Link
                href={`${adminPath(locale, name)}${name === "users" || name === "pricing" ? "" : carry}`}
                className="account-tab"
                aria-current={name === section ? "page" : undefined}
              >
                {t.nav[name]}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {range ? (
        <section aria-label={t.range.label} className="admin-range mt-6">
          <ul className="admin-presets">
            {RANGE_PRESETS.map((preset) => (
              <li key={preset}>
                <Link
                  href={`${here}?range=${preset}`}
                  className="admin-preset"
                  aria-current={range.key === preset ? "true" : undefined}
                >
                  {t.range.presets[preset]}
                </Link>
              </li>
            ))}
          </ul>
          {/* A plain GET form: the period goes into the address, with or without script. */}
          <form method="get" action={here} className="admin-custom" aria-label={t.range.custom}>
            <input type="hidden" name="range" value="custom" />
            <label>
              {t.range.from}
              <input type="date" name="from" defaultValue={range.from} max={range.to} required className="admin-date" />
            </label>
            <label>
              {t.range.to}
              <input type="date" name="to" defaultValue={range.to} required className="admin-date" />
            </label>
            <button type="submit" className="pill pill-ghost pill-sm">
              {t.range.apply}
            </button>
          </form>
          <p className="admin-range-note" data-range={`${range.from}/${range.to}`}>
            <strong>{t.range.shown(formatDay(range.from), formatDay(range.to))}</strong>
            {". "}
            {t.range.compared(formatDay(range.previous.from), formatDay(range.previous.to))}
          </p>
        </section>
      ) : null}

      <div className="mt-8 lg:mt-10">{children}</div>
    </div>
  );
}

/** A card of the admin panel: a heading, an optional note beside it, and its content. */
export function AdminPanel({
  title,
  note,
  aside,
  className,
  children,
}: {
  title: string;
  note?: ReactNode;
  /** Sits opposite the heading: a link to the full section. */
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={className ? `admin-panel ${className}` : "admin-panel"} aria-label={title}>
      <div className="admin-panel-head">
        <h2 className="t-h3">{title}</h2>
        {aside}
      </div>
      <div className="admin-panel-body">
        {note ? <p className="admin-panel-note mb-4 max-w-prose-text">{note}</p> : null}
        {children}
      </div>
    </section>
  );
}

/** What a section shows when its figures could not be read: nothing, and why. */
export function AdminFailed({ reason }: { reason: "failed" | "not-configured" }) {
  const { failed } = adminCopy;
  return (
    <div className="max-w-[46rem]">
      <Notice plain role="status" title={reason === "failed" ? failed.title : failed.notConfiguredTitle}>
        {reason === "failed" ? failed.body : failed.notConfiguredBody}
      </Notice>
    </div>
  );
}
