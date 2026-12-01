import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isSampleData } from "@/admin/current-source";
import { formatCount, formatUsd } from "@/admin/money";
import { getUsers, parsePage, parseUserSort } from "@/admin/queries";
import { USER_SORT_KEYS, type UserSort } from "@/admin/source";
import { requireAdmin } from "@/auth/admin";
import { AdminFailed, AdminPanel, AdminShell } from "@/components/admin/admin-shell";
import { DataTable } from "@/components/admin/data-table";
import { formatDay } from "@/components/admin/format";
import { adminInEnglish, adminMetadata, load } from "@/components/admin/load";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return adminMetadata((await params).locale, "users");
}

/**
 * Every account, a page of 25 at a time. The list can be longer than a page,
 * so the server sorts it: a header is a link that asks for the list in that
 * order, and the order and the page are in the address.
 */
export default async function AdminUsersPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  const session = await requireAdmin();
  await adminInEnglish(locale, "/admin/users", searchParams);
  const query = await searchParams;
  const sort = parseUserSort(query);
  const page = parsePage(query.page);
  const { admin: t } = getDictionary(locale);
  const loaded = await load(() => getUsers(session, { page, sort }));

  const base = `/${locale}/admin/users`;
  const address = (next: { sort: UserSort; page: number }) =>
    `${base}?sort=${next.sort.key}&dir=${next.sort.dir}${next.page > 1 ? `&page=${next.page}` : ""}`;
  // Pressing the column that is sorted turns it round; another column starts
  // with A for text and with the largest for figures and dates.
  const sortHrefs = Object.fromEntries(
    USER_SORT_KEYS.map((key) => [
      key,
      address({
        sort: {
          key,
          dir: sort.key === key ? (sort.dir === "asc" ? "desc" : "asc") : key === "email" ? "asc" : "desc",
        },
        page: 1,
      }),
    ]),
  );

  return (
    <AdminShell
      locale={locale}
      section="users"
      heading={t.users.heading}
      lead={t.users.lead}
      sample={isSampleData()}
    >
      {loaded.ok ? (
        (() => {
          const d = loaded.data;
          return (
            <AdminPanel
              title={t.users.table}
              aside={<p className="t-small text-muted">{t.users.count(d.total)}</p>}
            >
              <DataTable
                caption={t.users.table}
                columns={[
                  { key: "email", label: t.users.email },
                  { key: "joined", label: t.users.joined },
                  { key: "designs", label: t.users.designs, numeric: true },
                  { key: "cost", label: t.users.cost, numeric: true },
                  { key: "plan", label: t.users.plan },
                ]}
                rows={d.rows.map((user) => ({
                  id: user.userId,
                  cells: {
                    email: {
                      text: user.email,
                      href: `${base}/${user.userId}`,
                      detail: user.displayName ?? undefined,
                    },
                    joined: { text: user.joinedAt === "" ? t.notKnown : formatDay(user.joinedAt.slice(0, 10)) },
                    designs: { text: formatCount(user.designs) },
                    cost: { text: formatUsd(user.costUsd) },
                    plan:
                      user.plan === null
                        ? { text: t.users.noPlan, muted: true }
                        : { text: user.plan, detail: user.planStatus ?? undefined },
                  },
                }))}
                serverSort={{ current: sort, hrefs: sortHrefs }}
                empty={t.users.empty}
                labels={t.table}
              />
              {d.pages > 1 ? (
                <nav aria-label={t.users.pagination} className="admin-pager">
                  <p className="t-small text-muted">{t.users.page(d.page, d.pages)}</p>
                  <p className="flex gap-2">
                    <Link
                      href={address({ sort, page: Math.max(1, d.page - 1) })}
                      className="pill pill-ghost pill-sm"
                      aria-disabled={d.page <= 1}
                      tabIndex={d.page <= 1 ? -1 : undefined}
                    >
                      {t.users.previous}
                    </Link>
                    <Link
                      href={address({ sort, page: Math.min(d.pages, d.page + 1) })}
                      className="pill pill-ghost pill-sm"
                      aria-disabled={d.page >= d.pages}
                      tabIndex={d.page >= d.pages ? -1 : undefined}
                    >
                      {t.users.next}
                    </Link>
                  </p>
                </nav>
              ) : null}
            </AdminPanel>
          );
        })()
      ) : (
        <AdminFailed locale={locale} reason={loaded.reason} />
      )}
    </AdminShell>
  );
}
