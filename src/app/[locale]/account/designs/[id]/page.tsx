import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isAuthAvailable } from "@/auth/env";
import { toActiveProjects } from "@/billing/active-projects";
import { getBillingSource } from "@/billing/current-source";
import { requireUser } from "@/auth/session";
import { DeleteDesign } from "@/components/account/delete-design";
import { AccountNotConfigured } from "@/components/account/not-configured";
import { Notice } from "@/components/auth/notice";
import { Unlock } from "@/components/billing/unlock";
import { BeforeAfter } from "@/components/before-after";
import { ShoppingList } from "@/components/shopping-list";
import { loadCatalog } from "@/catalog/live";
import { pictureSrc } from "@/designs/pictures";
import { designShownFull } from "@/designs/preview";
import { getDesign } from "@/designs/store";
import { designCurrency, designDate, designTitle, toolName, toShoppingListDesign } from "@/designs/view";
import { getBillingCopy } from "@/i18n/dictionaries/billing";
import { getDictionary } from "@/i18n/get-dictionary";
import { isLocale } from "@/i18n/locales";

type Props = { params: Promise<{ locale: string; id: string }> };

// Rendered for each request, for any design id: the page shows the signed-in
// user's own data. The locale is still checked, as on every page.
export const dynamic = "force-dynamic";
export const dynamicParams = true;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) {
    return {};
  }
  // The title does not name the design: metadata is built before the visitor
  // is known to be its owner.
  const { designs } = getDictionary(locale).account;
  return { title: designs.title, robots: { index: false } };
}

/**
 * One design of the user's history: before and after, the shopping list with
 * its total, when and with which tool it was made, and a way to delete it.
 * Another user's design, like one that does not exist, is the 404 page.
 */
export default async function AccountDesignPage({ params }: Props) {
  const { locale, id } = await params;
  if (!isLocale(locale)) {
    notFound();
  }
  if (!isAuthAvailable()) {
    return <AccountNotConfigured locale={locale} />;
  }
  const history = `/${locale}/account/designs`;
  const session = await requireUser(`${history}/${id}`);
  const design = await getDesign(session.userId, id);
  if (design === null) {
    notFound();
  }

  const dictionary = getDictionary(locale);
  const { account: t, design: designText } = dictionary;
  const title = designTitle(design, locale);
  const catalog = await loadCatalog(designCurrency(design) === "EUR" ? "DE" : "GB");
  const view = toShoppingListDesign(design, locale, catalog);
  const hasRender = design.stored && design.renderPath !== null;
  const hasPhoto = design.stored && design.photoPath !== null;

  // While payments are on: a paid design is marked, and a preview can be unlocked.
  const billing = await getBillingSource();
  const project = billing !== null && design.projectId !== null ? await billing.getProjectForDesign(design.id) : null;
  const paid = billing !== null && design.projectId !== null && designShownFull(design, project);
  // A design of a refunded or disputed package stays with that package: it
  // cannot be unlocked again (checkout and attach take free previews only).
  const revoked = billing !== null && design.projectId !== null && !designShownFull(design, project);
  const unlockable = billing !== null && design.projectId === null && !designShownFull(design, project);
  const projects = unlockable && billing !== null ? toActiveProjects(await billing.listProjects(session.userId)) : [];

  return (
    <div className="container-page pt-8 pb-20 lg:pt-12 lg:pb-28">
      <nav aria-label={t.design.breadcrumb} className="t-small text-muted">
        <ol className="flex flex-wrap items-center gap-x-2.5">
          <li>
            <Link href={history} className="transition-colors duration-200 hover:text-ink">
              {t.designs.title}
            </Link>
          </li>
          <li aria-hidden="true" className="text-faint">
            /
          </li>
          <li aria-current="page" className="text-ink">
            {title}
          </li>
        </ol>
      </nav>

      <header className="mt-8 grid gap-x-8 gap-y-8 lg:mt-12 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-7">
          <h1 className="t-title">{title}</h1>
          {paid ? (
            <p className="t-label mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
              <span>{getBillingCopy(locale).unlock.paid}</span>
              {hasRender ? (
                <a
                  href={`/api/designs/${design.id}/picture?kind=render&size=full&download=1`}
                  download
                  className="pill pill-ghost pill-sm"
                >
                  {getBillingCopy(locale).unlock.download}
                </a>
              ) : null}
            </p>
          ) : null}
        </div>
        <dl className="t-small flex flex-wrap gap-x-10 gap-y-4 lg:col-span-5 lg:justify-end">
          <div>
            <dt className="t-label">{t.design.made}</dt>
            <dd className="mt-1.5 font-semibold">{designDate(design, locale)}</dd>
          </div>
          <div>
            <dt className="t-label">{t.design.tool}</dt>
            <dd className="mt-1.5 font-semibold">{toolName(design, locale)}</dd>
          </div>
          <div>
            <dt className="t-label">{t.design.market}</dt>
            <dd className="mt-1.5 font-semibold">
              {dictionary.countries[view.country]} ({view.currency})
            </dd>
          </div>
        </dl>
      </header>

      <div className="mt-10 grid gap-x-6 gap-y-6 lg:mt-12 lg:grid-cols-12 lg:items-start">
        <div className="lg:sticky lg:top-24 lg:col-span-7">
          {hasRender && hasPhoto ? (
            <figure className="card p-2">
              <BeforeAfter
                before={view.beforeImage}
                after={view.afterImage}
                alt={{
                  before: `${title}, ${t.design.beforeAlt}`,
                  after: `${title}, ${t.design.afterAlt}`,
                }}
                labels={{ before: designText.before, after: designText.after, slider: designText.slider }}
                sizes="(min-width: 1024px) 56vw, 100vw"
                priority
                unoptimized
              />
              <figcaption className="t-small px-3 pt-3 pb-2 text-faint">{designText.sliderHint}</figcaption>
            </figure>
          ) : hasRender ? (
            <figure className="card p-2">
              <Image
                src={pictureSrc(design.id, "render")}
                alt={`${title}, ${t.design.afterAlt}`}
                width={1600}
                height={1200}
                sizes="(min-width: 1024px) 56vw, 100vw"
                priority
                unoptimized
                className="aspect-[4/3] w-full rounded-panel object-cover"
              />
              <figcaption className="t-small px-3 pt-3 pb-2 text-faint">{t.design.renderOnly}</figcaption>
            </figure>
          ) : (
            <Notice plain title={t.design.missingTitle}>
              {t.design.missingBody}
            </Notice>
          )}
        </div>
        <div className="lg:col-span-5">
          {revoked ? (
            <div className="mb-6">
              <Notice plain>{getBillingCopy(locale).projects.revoked}</Notice>
            </div>
          ) : null}
          {unlockable ? (
            <div className="mb-6">
              <Unlock locale={locale} designId={design.id} projects={projects} />
            </div>
          ) : null}
          <ShoppingList design={view} locale={locale} />
        </div>
      </div>

      <div className="mt-10 border-t border-line pt-6 lg:mt-14">
        <DeleteDesign locale={locale} id={design.id} />
      </div>
    </div>
  );
}
