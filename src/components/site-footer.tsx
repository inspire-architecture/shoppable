import Link from "next/link";
import { siteConfig } from "@/config/site";
import { legalDocSlugs } from "@/content/legal";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";

export function SiteFooter({ locale }: { locale: Locale }) {
  const { footer, nav } = getDictionary(locale);
  const { company } = siteConfig;
  const home = `/${locale}`;

  return (
    <footer className="border-t border-line">
      <div className="container-page grid gap-x-8 gap-y-10 py-12 lg:grid-cols-12 lg:py-16">
        <div className="lg:col-span-5">
          <p className="font-display text-2xl leading-none font-medium tracking-[-0.02em]">
            {siteConfig.name}
          </p>
          <p className="t-small mt-4 max-w-[26rem] text-muted">{footer.tagline}</p>
          <p className="t-small mt-4 max-w-[26rem] border-l-2 border-accent pl-3">
            {footer.affiliateNote}
          </p>
        </div>

        <nav aria-label={footer.siteHeading} className="lg:col-span-2 lg:col-start-7">
          <h2 className="t-eyebrow font-sans">{footer.siteHeading}</h2>
          <ul className="t-small mt-4 space-y-2">
            <li>
              <Link href={`${home}/explore`} className="hover:underline">
                {nav.explore}
              </Link>
            </li>
            <li>
              <Link href={`${home}#how-it-works`} className="hover:underline">
                {nav.howItWorks}
              </Link>
            </li>
            <li>
              <Link href={`${home}#questions`} className="hover:underline">
                {nav.faq}
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-label={footer.legalHeading} className="lg:col-span-2">
          <h2 className="t-eyebrow font-sans">{footer.legalHeading}</h2>
          <ul className="t-small mt-4 space-y-2">
            {legalDocSlugs.map((slug) => (
              <li key={slug}>
                <Link href={`${home}/legal/${slug}`} className="hover:underline">
                  {footer.legal[slug]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="lg:col-span-2">
          <h2 className="t-eyebrow font-sans">{footer.companyHeading}</h2>
          <p className="t-small mt-4">
            {footer.operatedBy}{" "}
            <span className="whitespace-nowrap">{company.legalName}</span>,{" "}
            {company.country}
          </p>
        </div>
      </div>
    </footer>
  );
}
