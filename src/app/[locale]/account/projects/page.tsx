import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/auth/session";
import { getBillingSource } from "@/billing/current-source";
import { AccountShell } from "@/components/account/account-shell";
import { PillButton } from "@/components/ui/pill-button";
import { getBillingCopy } from "@/i18n/dictionaries/billing";
import { isLocale } from "@/i18n/locales";
import { formatDate } from "@/lib/format";

type Props = { params: Promise<{ locale: string }> };

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = getBillingCopy(locale).projects;
  return { title: t.title, description: t.lead, robots: { index: false } };
}

/** The signed-in customer's paid projects, newest first. */
export default async function ProjectsPage({ params }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const source = await getBillingSource();
  if (source === null) notFound();
  const session = await requireUser(`/${locale}/account/projects`);
  const projects = await source.listProjects(session.userId);
  const t = getBillingCopy(locale).projects;

  return (
    <AccountShell locale={locale} current="projects" heading={t.title} lead={t.lead} paidTabs>
      {projects.length === 0 ? (
        <div className="grid justify-items-start gap-6">
          <p>{t.empty}</p>
          <PillButton href={`/${locale}/pricing`} variant="ghost" arrow>
            {t.toPricing}
          </PillButton>
        </div>
      ) : (
        <ul className="grid gap-4">
          {projects.map((project) => (
            <li key={project.id} className="card flex flex-wrap items-center justify-between gap-4 p-6">
              <div>
                <p className="t-label">{project.name}</p>
                <p className="mt-2 text-sm">
                  {formatDate(project.createdAt.slice(0, 10), locale)} ·{" "}
                  {project.status === "active"
                    ? t.designsLeft(Math.max(project.designsTotal - project.designsUsed, 0))
                    : t.revoked}
                </p>
              </div>
              <Link href={`/${locale}/account/projects/${project.id}`} className="underline">
                {t.open}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AccountShell>
  );
}
