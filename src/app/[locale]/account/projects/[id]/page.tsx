import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/auth/session";
import { type Breakdown, type ChosenDesign, projectBreakdown } from "@/billing/breakdown";
import { chosenDesigns } from "@/billing/chosen";
import { getBillingSource } from "@/billing/current-source";
import { formatMoney, parseMajor } from "@/budget/money";
import { AccountShell } from "@/components/account/account-shell";
import { Notice } from "@/components/auth/notice";
import { ChooseDesign } from "@/components/billing/choose-design";
import { PrintButton } from "@/components/billing/print-button";
import { listProjectDesigns } from "@/designs/store";
import type { Currency, StoredDesign } from "@/designs/types";
import { designTitle } from "@/designs/view";
import { getBillingCopy } from "@/i18n/dictionaries/billing";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale, type Locale, localeTags } from "@/i18n/locales";

type Props = { params: Promise<{ locale: string; id: string }> };

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  return { title: getBillingCopy(locale).projects.title, robots: { index: false } };
}

function money(minor: number, currency: Currency, locale: Locale): string {
  return formatMoney({ minor, currency }, localeTags[locale]);
}

/** The breakdown, or null when the chosen designs cannot be added up. */
function breakdownOf(chosen: ChosenDesign[]): Breakdown | null {
  try {
    return projectBreakdown(chosen);
  } catch {
    return null;
  }
}

/**
 * One paid project: its designs room by room, the design chosen for each
 * room, and, as the package gives them, the budget breakdown and the
 * shopping list of the whole home. Another user's project is the 404 page.
 */
export default async function ProjectPage({ params }: Props) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  const source = await getBillingSource();
  if (source === null) notFound();
  const session = await requireUser(`/${locale}/account/projects/${id}`);
  const project = UUID.test(id) ? await source.getProject(session.userId, id) : null;
  if (project === null) notFound();

  const t = getBillingCopy(locale).projects;
  const categories = getDictionary(locale).shoppingList.categories as Record<string, string>;
  const active = project.status === "active";
  const designs = await listProjectDesigns(session.userId, project.id);
  const chosenIds = new Set(project.rooms.map((r) => r.chosenDesignId).filter((d) => d !== null));
  const rooms = [
    ...project.rooms.map((r) => r.room),
    ...designs.map((d) => d.room).filter((room): room is string => room !== null),
  ].filter((room, index, all) => all.indexOf(room) === index);
  const byRoom = (room: string): StoredDesign[] => designs.filter((d) => d.room === room);

  const chosen = active && (project.budgetBreakdown || project.homeList) ? await chosenDesigns(session.userId, project) : [];
  const breakdown = project.budgetBreakdown && chosen.length > 0 ? breakdownOf(chosen) : null;
  const lead = active
    ? `${t.designsLeft(Math.max(project.designsTotal - project.designsUsed, 0))} · ${t.roomsLeft(
        Math.max(project.roomsTotal - project.rooms.length, 0),
      )}`
    : t.lead;

  return (
    <AccountShell locale={locale} current="projects" heading={project.name} lead={lead} paidTabs>
      <div className="grid gap-10">
        <p className="print:hidden">
          <Link href={`/${locale}/account/projects`} className="underline">
            {t.back}
          </Link>
        </p>

        {active ? null : <Notice plain>{t.revoked}</Notice>}

        {rooms.length === 0 ? <p>{t.noDesigns}</p> : null}
        {rooms.map((room) => (
          <section key={room} aria-label={room} className="grid gap-4 print:hidden">
            <h2 className="t-heading">{room}</h2>
            <ul className="grid gap-3">
              {byRoom(room).map((design) => (
                <li key={design.id} className="card flex flex-wrap items-center justify-between gap-4 p-5">
                  <Link href={`/${locale}/account/designs/${design.id}`} className="underline">
                    {designTitle(design, locale)}
                  </Link>
                  {chosenIds.has(design.id) ? (
                    <span className="t-label">{t.chosen}</span>
                  ) : active ? (
                    <ChooseDesign
                      projectId={project.id}
                      room={room}
                      designId={design.id}
                      label={t.choose}
                      failed={t.chooseFailed}
                    />
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ))}

        {active && project.budgetBreakdown ? (
          <section aria-labelledby="breakdown-title" className="grid gap-4 print:hidden">
            <h2 id="breakdown-title" className="t-heading">
              {t.breakdownTitle}
            </h2>
            {chosen.length === 0 ? (
              <p>{t.breakdownEmpty}</p>
            ) : breakdown === null ? (
              <p>{t.mixedCurrencies}</p>
            ) : (
              <table aria-labelledby="breakdown-title" className="w-full max-w-[46rem] text-left text-sm">
                <thead>
                  <tr>
                    <th scope="col">{t.breakdownRoom}</th>
                    <th scope="col">{t.breakdownCategory}</th>
                    <th scope="col" className="text-right">
                      {t.breakdownAmount}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {breakdown.rooms.flatMap((room) => [
                    ...room.byCategory.map((line) => (
                      <tr key={`${room.room}-${line.category}`}>
                        <td>{room.room}</td>
                        <td>{categories[line.category] ?? t.other}</td>
                        <td className="text-right">{money(line.totalMinor, breakdown.currency, locale)}</td>
                      </tr>
                    )),
                    <tr key={`${room.room}-total`} className="font-semibold">
                      <td>{room.room}</td>
                      <td>{t.breakdownTotal}</td>
                      <td className="text-right">{money(room.totalMinor, breakdown.currency, locale)}</td>
                    </tr>,
                  ])}
                </tbody>
                <tfoot>
                  <tr className="font-semibold">
                    <th scope="row" colSpan={2}>
                      {t.breakdownTotal}
                    </th>
                    <td className="text-right">{money(breakdown.totalMinor, breakdown.currency, locale)}</td>
                  </tr>
                </tfoot>
              </table>
            )}
          </section>
        ) : null}

        {active && project.homeList ? (
          <section aria-labelledby="home-list-title" className="grid gap-4">
            <h2 id="home-list-title" className="t-heading">
              {t.homeListTitle}
            </h2>
            <div className="flex flex-wrap gap-4 print:hidden">
              <a href={`/api/projects/${project.id}/list?locale=${locale}`} className="pill pill-sm" download>
                {t.csv}
              </a>
              <PrintButton label={t.print} />
            </div>
            {chosen.length === 0 ? (
              <p>{t.homeListEmpty}</p>
            ) : (
              <table aria-labelledby="home-list-title" className="w-full text-left text-sm">
                <thead>
                  <tr>
                    <th scope="col">{t.breakdownRoom}</th>
                    <th scope="col">{t.product}</th>
                    <th scope="col">{t.retailer}</th>
                    <th scope="col" className="text-right">
                      {t.price}
                    </th>
                    <th scope="col" className="text-right">
                      {t.quantity}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {chosen.flatMap(({ room, design }) =>
                    design.items.map((item) => (
                      <tr key={`${room}-${item.id}`}>
                        <td>{room}</td>
                        <td>
                          {item.url !== null && !item.illustrative ? (
                            <a href={item.url} rel="nofollow noopener noreferrer sponsored" target="_blank">
                              {item.name}
                            </a>
                          ) : (
                            item.name
                          )}
                          {item.illustrative ? <span className="block text-faint">{t.illustrative}</span> : null}
                        </td>
                        <td>{item.retailer ?? ""}</td>
                        <td className="text-right">
                          {item.price === null || item.currency === null
                            ? ""
                            : money(parseMajor(item.price.toFixed(2), item.currency).minor, item.currency, locale)}
                        </td>
                        <td className="text-right">{item.quantity}</td>
                      </tr>
                    )),
                  )}
                </tbody>
              </table>
            )}
          </section>
        ) : null}
      </div>
    </AccountShell>
  );
}
