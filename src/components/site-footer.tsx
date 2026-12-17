import Link from "next/link";
import { companyDisplayName, siteConfig } from "@/config/site";
import { legalDocSlugs } from "@/content/legal";
import { countryName } from "@/i18n/countries";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { hasToolsRoute } from "@/lib/routes";
import { LanguageSwitch } from "./language-switch";
import { BrandMark } from "./ui/icons";

const linkClass = "text-muted transition-colors duration-200 hover:text-ink";

export function SiteFooter({ locale }: { locale: Locale }) {
  const { footer, nav } = getDictionary(locale);
  const { company } = siteConfig;
  const home = `/${locale}`;

  return (
    <footer className="border-t border-line">
      <div className="container-page pt-14 pb-10 lg:pt-20">
        <div className="grid gap-x-8 gap-y-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="flex items-center gap-3 text-[1.75rem] leading-none font-bold tracking-[-0.04em]">
              <BrandMark width={30} height={30} />
              {siteConfig.name}
            </p>
            <p className="mt-5 max-w-[24rem] text-muted">{footer.tagline}</p>
          </div>

          <nav aria-label={footer.siteHeading} className="lg:col-span-2 lg:col-start-7">
            <h2 className="t-label">{footer.siteHeading}</h2>
            <ul className="t-small mt-5 space-y-3">
              <li>
                <Link href={`${home}/explore`} className={linkClass}>
                  {nav.explore}
                </Link>
              </li>
              {hasToolsRoute() ? (
                <li>
                  <Link href={`${home}/tools`} className={linkClass}>
                    {nav.tools}
                  </Link>
                </li>
              ) : null}
              <li>
                <Link href={`${home}#how-it-works`} className={linkClass}>
                  {nav.howItWorks}
                </Link>
              </li>
              <li>
                <Link href={`${home}#questions`} className={linkClass}>
                  {nav.faq}
                </Link>
              </li>
            </ul>
          </nav>

          <nav aria-label={footer.legalHeading} className="lg:col-span-2">
            <h2 className="t-label">{footer.legalHeading}</h2>
            <ul className="t-small mt-5 space-y-3">
              {legalDocSlugs.map((slug) => (
                <li key={slug}>
                  <Link href={`${home}/legal/${slug}`} className={linkClass}>
                    {footer.legal[slug]}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="lg:col-span-2">
            <h2 className="t-label">{footer.companyHeading}</h2>
            <p className="t-small mt-5 text-muted">
              {footer.operatedBy}{" "}
              <span className="text-ink">{companyDisplayName(company)}</span>,{" "}
              {countryName(company.country, locale)}
            </p>
          </div>
        </div>

        <div className="mt-14 flex flex-wrap items-start justify-between gap-x-8 gap-y-5 border-t border-line pt-6 lg:mt-20">
          <p className="t-small max-w-[46rem] text-faint">{footer.affiliateNote}</p>
          <LanguageSwitch locale={locale} label={nav.language} />
        </div>
      </div>
    </footer>
  );
}
