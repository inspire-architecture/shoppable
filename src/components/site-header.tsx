import Link from "next/link";
import { siteConfig } from "@/config/site";
import { getDictionary } from "@/i18n/get-dictionary";
import type { Locale } from "@/i18n/locales";
import { hasToolsRoute } from "@/lib/routes";
import { AccountMenu } from "./auth/account-menu";
import { LanguageSwitch } from "./language-switch";
import { type NavItem, SiteNav } from "./site-nav";
import { BrandMark } from "./ui/icons";

/**
 * The floating pill navigation: wordmark, links, the product's status, the
 * language switch and the account control in one bar that stays at the top
 * of the page.
 */
export function SiteHeader({ locale }: { locale: Locale }) {
  const { nav, auth } = getDictionary(locale);
  const home = `/${locale}`;
  const items: NavItem[] = [
    { href: `${home}/explore`, label: nav.explore },
    // The tools directory is linked as soon as its route exists.
    ...(hasToolsRoute() ? [{ href: `${home}/tools`, label: nav.tools }] : []),
    { href: `${home}#how-it-works`, label: nav.howItWorks },
    { href: `${home}#questions`, label: nav.faq },
  ];

  return (
    <header className="site-header">
      <div className="nav-pill">
        <Link
          href={home}
          aria-label={nav.home}
          className="flex min-h-11 items-center gap-2.5 rounded-full pr-2 text-[1.0625rem] leading-none font-bold tracking-[-0.03em]"
        >
          <BrandMark />
          {siteConfig.name}
        </Link>
        <SiteNav
          label={nav.label}
          items={items}
          labels={{ openMenu: nav.openMenu, closeMenu: nav.closeMenu }}
          // On a narrow screen the bar has no room for it: it is in the menu.
          panelEnd={<LanguageSwitch locale={locale} label={nav.language} className="lang-switch-panel" />}
        />
        <div className="nav-end">
          <p className="nav-status items-center gap-2 text-[0.8125rem] font-medium whitespace-nowrap text-muted">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-accent" />
            {nav.status}
          </p>
          <LanguageSwitch locale={locale} label={nav.language} className="lang-switch-bar" />
          <AccountMenu locale={locale} labels={auth.menu} />
        </div>
      </div>
    </header>
  );
}
