import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isSampleData } from "@/admin/current-source";
import { formatCount, formatMoney, formatUsd } from "@/admin/money";
import { getUserDesigns } from "@/admin/queries";
import { requireAdmin } from "@/auth/admin";
import { AdminFailed, AdminPanel, AdminShell } from "@/components/admin/admin-shell";
import { DataTable } from "@/components/admin/data-table";
import { formatDay, formatMoment } from "@/components/admin/format";
import { adminInEnglish, adminMetadata, load } from "@/components/admin/load";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";
import { getTool } from "@/tools/registry";

type Props = { params: Promise<{ locale: string; id: string }> };

export const dynamic = "force-dynamic";
export const dynamicParams = true;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return adminMetadata((await params).locale, "user");
}

/**
 * One account and its designs, as a list. The pictures of a design stay
 * private to their owner and are not shown, even here.
 */
export default async function AdminUserPage({ params }: Props) {
  const { locale, id } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  const session = await requireAdmin();
  await adminInEnglish(locale, `/admin/users/${encodeURIComponent(id)}`);
  const { admin: t } = getDictionary(locale);
  const loaded = await load(() => getUserDesigns(session, id));
  if (loaded.ok && loaded.data === null) {
    notFound();
  }
  const found = loaded.ok ? loaded.data : null;

  return (
    <AdminShell
      locale={locale}
      section="users"
      heading={t.user.heading}
      lead={found ? found.user.email : t.users.lead}
      sample={isSampleData()}
    >
      <nav aria-label={t.user.breadcrumb} className="t-small mb-6 text-muted">
        <ol className="flex flex-wrap items-center gap-x-2.5">
          <li>
            <Link href={`/${locale}/admin/users`} className="transition-colors duration-200 hover:text-ink">
              {t.nav.users}
            </Link>
          </li>
          <li aria-hidden="true" className="text-faint">
            /
          </li>
          <li aria-current="page" className="text-ink [overflow-wrap:anywhere]">
            {found?.user.email ?? id}
          </li>
        </ol>
      </nav>

      {found ? (
        <div className="grid gap-4 lg:gap-6">
          <dl className="card flex flex-wrap gap-x-12 gap-y-5 p-6 lg:p-8">
            {[
              [t.user.joined, found.user.joinedAt === "" ? t.notKnown : formatDay(found.user.joinedAt.slice(0, 10))],
              [t.user.market, found.user.market ?? t.notKnown],
              [t.user.designs, formatCount(found.user.designs)],
              [t.user.cost, formatUsd(found.user.costUsd)],
              [t.user.plan, found.user.plan ?? t.users.noPlan],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="t-label">{label}</dt>
                <dd className="mt-1.5 font-semibold">{value}</dd>
              </div>
            ))}
          </dl>

          <AdminPanel title={t.user.designs} note={t.user.note}>
            <DataTable
              caption={t.user.designs}
              columns={[
                { key: "design", label: t.user.design },
                { key: "tool", label: t.user.tool },
                { key: "made", label: t.user.made },
                { key: "pictures", label: t.user.pictures },
                { key: "total", label: t.user.total, numeric: true },
              ]}
              rows={found.designs.map((design) => ({
                id: design.id,
                cells: {
                  design: { text: design.title ?? t.user.untitled },
                  tool: { text: getTool(design.toolSlug)?.name ?? design.toolSlug },
                  made: { text: formatMoment(design.createdAt, t.notKnown), sort: design.createdAt },
                  pictures: { text: design.stored ? t.user.kept : t.user.notKept, muted: !design.stored },
                  total:
                    design.total === null || design.currency === null
                      ? { text: t.notKnown, sort: -1, muted: true }
                      : { text: formatMoney({ amount: design.total, currency: design.currency }), sort: design.total },
                },
              }))}
              initialSort={{ key: "made", dir: "desc" }}
              empty={t.user.empty}
              labels={t.table}
            />
          </AdminPanel>
        </div>
      ) : (
        <AdminFailed locale={locale} reason={loaded.ok ? "failed" : loaded.reason} />
      )}
    </AdminShell>
  );
}
