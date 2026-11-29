import Link from "next/link";
import { siteConfig } from "@/config/site";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";

export function SiteHeader({ locale }: { locale: Locale }) {
  const { nav } = getDictionary(locale);
  const home = `/${locale}`;

  return (
    <header className="border-b border-line">
      <div className="container-page flex items-baseline justify-between gap-6 py-5">
        <Link
          href={home}
          aria-label={nav.home}
          className="font-display text-[1.625rem] leading-none font-medium tracking-[-0.02em]"
        >
          {siteConfig.name}
        </Link>
        <nav aria-label={nav.label}>
          <ul className="flex items-baseline gap-6 text-[0.9375rem] font-medium sm:gap-8">
            <li className="hidden sm:block">
              <Link href={`${home}#how-it-works`} className="hover:text-primary">
                {nav.howItWorks}
              </Link>
            </li>
            <li className="hidden sm:block">
              <Link href={`${home}#questions`} className="hover:text-primary">
                {nav.faq}
              </Link>
            </li>
            <li>
              <Link
                href={`${home}/explore`}
                className="underline decoration-accent decoration-2 underline-offset-[6px] hover:text-primary"
              >
                {nav.explore}
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
